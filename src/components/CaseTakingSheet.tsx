import React, { useState, useMemo } from 'react';
import { 
  FileText, 
  User, 
  Brain, 
  Heart, 
  Flame, 
  Activity, 
  Plus, 
  Trash2, 
  CheckCircle2, 
  Pill, 
  Save, 
  Clock, 
  Thermometer, 
  Sparkles, 
  Search, 
  Layers, 
  Calendar,
  AlertTriangle,
  RotateCcw,
  Check,
  FileHeart,
  ShieldAlert,
  Lock,
  ChevronDown,
  ChevronUp,
  Scissors,
  History,
  Stethoscope,
  Edit3
} from 'lucide-react';
import { 
  Patient, 
  CaseRecord, 
  PrescriptionItem, 
  FollowUpEntry, 
  MiasmType, 
  ThermalState, 
  ThirstState, 
  PotencyScale, 
  MedicineVehicle, 
  ClinicSettings,
  RepertoryRubric,
  StructuredMedicalHistory,
  ActiveActorContext
} from '../types';
import { COMMON_REMEDIES, COMMON_RUBRICS, POTENCY_OPTIONS, VEHICLE_OPTIONS, FREQUENCY_OPTIONS } from '../data/homeopathicMateria';
import { saveCases, savePatients } from '../services/storage';
import { canEditRecord } from '../services/clinicApi';
import { PatientSearchLookup } from './PatientSearchLookup';
import { StructuredMedicalHistoryManager } from './StructuredMedicalHistoryManager';

interface CaseTakingSheetProps {
  patients: Patient[];
  cases: CaseRecord[];
  activePatientId: string | null;
  settings: ClinicSettings;
  actor?: ActiveActorContext | null;
  onCasesUpdated: (cases: CaseRecord[]) => void;
  onPatientsUpdated?: (patients: Patient[]) => void;
  onNavigateToRxPrint?: (rx: PrescriptionItem[], patient: Patient) => void;
}

export const CaseTakingSheet: React.FC<CaseTakingSheetProps> = ({
  patients,
  cases,
  activePatientId,
  settings,
  actor = null,
  onCasesUpdated,
  onPatientsUpdated,
  onNavigateToRxPrint
}) => {
  const [selectedPatientId, setSelectedPatientId] = useState<string>(activePatientId || (patients[0]?.id || ''));
  const [activeTab, setActiveTab] = useState<'history' | 'mind' | 'generals' | 'particulars' | 'miasm' | 'repertory' | 'prescription' | 'followup'>('history');
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  React.useEffect(() => {
    if (activePatientId) {
      setSelectedPatientId(activePatientId);
      setCurrentCaseId('');
    }
  }, [activePatientId]);

  const activePatient = useMemo(() => {
    return patients.find((p) => p.id === selectedPatientId) || patients[0];
  }, [patients, selectedPatientId]);

  // Existing cases for this patient
  const patientCases = useMemo(() => {
    return cases.filter((c) => c.patientId === selectedPatientId);
  }, [cases, selectedPatientId]);

  const [currentCaseId, setCurrentCaseId] = useState<string>('');

  const loadedCase = useMemo(() => {
    if (!currentCaseId) return null;
    return cases.find((c) => c.id === currentCaseId) || null;
  }, [cases, currentCaseId]);

  const isCreatingNewCase = !loadedCase;
  const canEditFullCase = isCreatingNewCase || !actor || canEditRecord(actor, loadedCase);
  const canEditPatientHistory = Boolean(activePatient && (!actor || canEditRecord(actor, activePatient)));

  const [historySubTab, setHistorySubTab] = useState<'conditions' | 'surgeries' | 'allergies' | 'additional'>('conditions');
  const [isHistoryOverviewExpanded, setIsHistoryOverviewExpanded] = useState<boolean>(true);
  const [hasUnsavedHistoryChanges, setHasUnsavedHistoryChanges] = useState<boolean>(false);
  const [isSavingHistory, setIsSavingHistory] = useState<boolean>(false);

  const showSaveNotice = (msg: string) => {
    setSaveNotice(msg);
    setTimeout(() => setSaveNotice(null), 4000);
  };

  // Helper for structured medical history (preserving legacy patient free-text history when structured fields are empty)
  const getInitialMedicalHistory = (pat?: Patient): StructuredMedicalHistory => {
    const existing = pat?.structuredMedicalHistory;
    const chronicConditions = existing?.chronicConditions || [];
    const pastSurgeries = existing?.pastSurgeries || [];
    const knownAllergies = existing?.knownAllergies || [];
    const hasStructuredEntries =
      chronicConditions.length > 0 ||
      pastSurgeries.length > 0 ||
      Boolean(existing?.generalRemarks?.trim());

    return {
      chronicConditions,
      pastSurgeries,
      knownAllergies,
      childhoodIllnesses: existing?.childhoodIllnesses || '',
      vaccinationHistory: existing?.vaccinationHistory || '',
      familyGeneticHistory: existing?.familyGeneticHistory || pat?.familyHistory || '',
      habitsAddictions: existing?.habitsAddictions || '',
      generalRemarks: existing?.generalRemarks || (!hasStructuredEntries ? (pat?.medicalHistory || '') : '')
    };
  };

  const buildLegacyHistoryFields = (history: StructuredMedicalHistory, fallbackPatient?: Patient) => {
    const legacyConditions = (history.chronicConditions || [])
      .map((c) => `${c.condition} (${c.status}${c.diagnosedYear ? `, ${c.diagnosedYear}` : ''})`)
      .join('; ');
    const legacySurgeries = (history.pastSurgeries || [])
      .map((s) => `${s.procedure} (${s.year || 'past'})`)
      .join('; ');
    const remarks = (history.generalRemarks || '').trim();
    const combinedMedHistory = [
      legacyConditions ? `Chronic: ${legacyConditions}` : '',
      legacySurgeries ? `Surgeries: ${legacySurgeries}` : '',
      remarks
    ]
      .filter(Boolean)
      .join(' | ')
      .slice(0, 3900);

    const legacyAllergies = (history.knownAllergies || [])
      .map((a) => `${a.allergen} [${a.severity}${a.reaction ? ` - ${a.reaction}` : ''}]`)
      .join('; ')
      .slice(0, 1900);

    const familyHistory = (history.familyGeneticHistory || fallbackPatient?.familyHistory || '').slice(0, 3900);

    return {
      medicalHistory: combinedMedHistory || fallbackPatient?.medicalHistory || '',
      allergies: legacyAllergies || fallbackPatient?.allergies || '',
      familyHistory
    };
  };

  const handleStartNewCase = () => {
    setCurrentCaseId('');
    setCaseDate(new Date().toISOString().slice(0, 10));
    setCaseType('Chronic');
    setDescription(activePatient?.chiefComplaints || '');
    setCaseMedicalHistory(getInitialMedicalHistory(activePatient));
    setHasUnsavedHistoryChanges(false);
    setActiveTab('history');
  };

  // Form State for Case Taking
  const [caseType, setCaseType] = useState<'Acute' | 'Chronic' | 'Follow-up'>('Chronic');
  const [caseDate, setCaseDate] = useState<string>(new Date().toISOString().slice(0, 10));

  // Chief Complaint
  const [duration, setDuration] = useState('6 months');
  const [onsetDate, setOnsetDate] = useState('');
  const [description, setDescription] = useState(activePatient?.chiefComplaints || '');
  const [causation, setCausation] = useState('Grief and prolonged emotional stress');

  // Structured Medical History state for the case
  const [caseMedicalHistory, setCaseMedicalHistory] = useState<StructuredMedicalHistory>(() =>
    getInitialMedicalHistory(activePatient)
  );

  const handleMedicalHistoryChange = (updated: StructuredMedicalHistory) => {
    setCaseMedicalHistory(updated);
    setHasUnsavedHistoryChanges(true);
  };

  const jumpToHistorySection = (subTab: 'conditions' | 'surgeries' | 'allergies' | 'additional' = 'conditions') => {
    setActiveTab('history');
    setHistorySubTab(subTab);
    window.setTimeout(() => {
      document.getElementById('dedicated-chronic-past-history')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleSavePatientMedicalHistory = async () => {
    if (!activePatient || isSavingHistory) return;
    setIsSavingHistory(true);
    try {
      let savedTargetCount = 0;

      if (onPatientsUpdated && canEditPatientHistory) {
        const legacy = buildLegacyHistoryFields(caseMedicalHistory, activePatient);
        const updatedPatients = patients.map((p) => {
          if (p.id === activePatient.id) {
            return {
              ...p,
              structuredMedicalHistory: caseMedicalHistory,
              medicalHistory: legacy.medicalHistory,
              allergies: legacy.allergies,
              familyHistory: legacy.familyHistory
            };
          }
          return p;
        });
        await savePatients(updatedPatients);
        onPatientsUpdated(updatedPatients);
        savedTargetCount += 1;
      }

      if (loadedCase && canEditFullCase) {
        const updatedCases = cases.map((c) =>
          c.id === loadedCase.id
            ? {
                ...c,
                medicalHistory: caseMedicalHistory
              }
            : c
        );
        await saveCases(updatedCases);
        onCasesUpdated(updatedCases);
        savedTargetCount += 1;
      }

      setHasUnsavedHistoryChanges(false);
      if (savedTargetCount > 0) {
        showSaveNotice('Chronic health conditions & past medical history saved to server database!');
      } else {
        showSaveNotice('History staged for this case sheet. Click "Save Case Sheet" to persist the new case.');
      }
    } finally {
      setIsSavingHistory(false);
    }
  };

  const lastSyncedPatientIdRef = React.useRef<string | undefined>(activePatient?.id);

  // Sync medical history when patient selection changes or when fresh server data arrives without unsaved edits
  React.useEffect(() => {
    if (!activePatient || currentCaseId) return;
    const switchedPatient = lastSyncedPatientIdRef.current !== activePatient.id;
    if (switchedPatient) {
      lastSyncedPatientIdRef.current = activePatient.id;
      setCaseMedicalHistory(getInitialMedicalHistory(activePatient));
      setDescription(activePatient.chiefComplaints || '');
      setHasUnsavedHistoryChanges(false);
    } else if (!hasUnsavedHistoryChanges) {
      setCaseMedicalHistory(getInitialMedicalHistory(activePatient));
    }
  }, [activePatient, currentCaseId, hasUnsavedHistoryChanges]);

  // Mind & Disposition
  const [fearsPhobias, setFearsPhobias] = useState('Fear of darkness, robbers, failure in work');
  const [anxieties, setAnxieties] = useState('Anticipatory anxiety before meetings, health of children');
  const [emotionalState, setEmotionalState] = useState('Sensitive, bottles emotions, weeping worsens with consolation');
  const [angerTemperament, setAngerTemperament] = useState('Brooding, harbors past insults');
  const [memoryConcentration, setMemoryConcentration] = useState('Absent-minded while reading, sharp memory for past grief');
  const [delusionsDreams, setDelusionsDreams] = useState('Dreams of robbers entering the house, falling into water');
  const [socialBehavior, setSocialBehavior] = useState('Introverted, prefers solitude or 1 close confidante');

  // Physical Generals
  const [appetite, setAppetite] = useState('Normal, but loses appetite when anxious');
  const [cravings, setCravings] = useState<string[]>(['Salt', 'Chilled water', 'Spicy']);
  const [aversions, setAversions] = useState<string[]>(['Fatty meat', 'Milk']);
  const [thirst, setThirst] = useState<ThirstState>('Unquenchable thirst for cold water');
  const [thermalState, setThermalState] = useState<ThermalState>('Hot');
  const [perspiration, setPerspiration] = useState('Profuse on face and scalp during mental exertion');
  const [sleepAndDreams, setSleepAndDreams] = useState('Difficulty sleeping before 1 AM, waking unrefreshed');
  const [tongueExam, setTongueExam] = useState('Clean, mapped with red patches, dry cracked lower lip');
  const [stoolUrine, setStoolUrine] = useState('Dry crumbling stool every 2 days, copious urination');

  // Particulars & Modalities
  const [locationOrgans, setLocationOrgans] = useState('Head, right temple radiating to occiput');
  const [sensation, setSensation] = useState('Hammering, throbbing, bursting pain');
  const [aggravations, setAggravations] = useState<string[]>(['10 AM to 3 PM', 'Bright sunshine / heat', 'Consolation', 'Mental strain']);
  const [ameliorations, setAmeliorations] = useState<string[]>(['Dark cool room', 'Hard pressure on forehead', 'Cold water splash', 'Fasting']);
  const [concomitants, setConcomitants] = useState('Visual aura with zigzag sparks and nausea');

  // Miasmatic Analysis
  const [dominantMiasm, setDominantMiasm] = useState<MiasmType>('Psora');
  const [secondaryMiasm, setSecondaryMiasm] = useState<MiasmType>('Sycosis');
  const [psoraWeight, setPsoraWeight] = useState(65);
  const [sycosisWeight, setSycosisWeight] = useState(25);
  const [syphilisWeight, setSyphilisWeight] = useState(10);
  const [tubercularWeight, setTubercularWeight] = useState(0);
  const [miasmNotes, setMiasmNotes] = useState('Strong psoric hypersensitivity with sycotic fixations.');

  // Repertory & Rubrics
  const [selectedRubrics, setSelectedRubrics] = useState<RepertoryRubric[]>([COMMON_RUBRICS[1], COMMON_RUBRICS[9]]);
  const [rubricSearch, setRubricSearch] = useState('');
  const [totalityOfSymptoms, setTotalityOfSymptoms] = useState('Hot thermal + unquenchable thirst + craves salt + < consolation + sun headache = Natrum Mur');
  const [differentialDiagnosis, setDifferentialDiagnosis] = useState('Natrum Muriaticum > Ignatia Amara > Sepia');
  const [clinicalDiagnosis, setClinicalDiagnosis] = useState('Chronic Ophthalmic Sun Migraine');

  // Prescriptions
  const [prescriptions, setPrescriptions] = useState<PrescriptionItem[]>([
    {
      id: `rx-${Date.now()}`,
      remedyName: 'Natrum Muriaticum',
      potency: '200C',
      vehicle: 'Sugar Globules / Pills #30',
      dosage: '4 pills',
      frequency: 'Single dose (Stat)',
      durationDays: 1,
      instructions: 'Take in morning empty stomach on day 1.'
    },
    {
      id: `rx-${Date.now() + 1}`,
      remedyName: 'Placebo (Sac Lac)',
      potency: '30C',
      vehicle: 'Sugar Globules / Pills #30',
      dosage: '4 pills TDS',
      frequency: 'Three times daily (TDS)',
      durationDays: 28,
      instructions: 'Take 4 pills thrice daily before meals.'
    }
  ]);

  // Follow-ups
  const [followUps, setFollowUps] = useState<FollowUpEntry[]>([
    {
      id: `fu-${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
      symptomChanges: '75% reduction in headache attacks. Vitality and sleep significantly improved.',
      herringsLawAssessment: 'Above downwards (Favorable)',
      vitalEnergy: 'Strong / High',
      prescribedChange: 'Continue Sac Lac placebo. No repetition of similimum needed.',
      nextFollowUpDate: '2026-09-20',
      notes: 'Healing process progressing in strict accordance with Herring\'s Law of Cure.'
    }
  ]);

  // Handle Load Existing Case
  const handleLoadCase = (c: CaseRecord) => {
    setCurrentCaseId(c.id);
    setCaseType(c.caseType);
    setCaseDate(c.caseDate);
    setDuration(c.chiefComplaint?.duration || '');
    setOnsetDate(c.chiefComplaint?.onsetDate || '');
    setDescription(c.chiefComplaint?.description || '');
    setCausation(c.chiefComplaint?.causation || '');

    if (c.mindDisposition) {
      setFearsPhobias(c.mindDisposition.fearsPhobias || '');
      setAnxieties(c.mindDisposition.anxieties || '');
      setEmotionalState(c.mindDisposition.emotionalState || '');
      setAngerTemperament(c.mindDisposition.angerTemperament || '');
      setMemoryConcentration(c.mindDisposition.memoryConcentration || '');
      setDelusionsDreams(c.mindDisposition.delusionsDreams || '');
      setSocialBehavior(c.mindDisposition.socialBehavior || '');
    }

    if (c.physicalGenerals) {
      setAppetite(c.physicalGenerals.appetite || '');
      setCravings(c.physicalGenerals.cravings || []);
      setAversions(c.physicalGenerals.aversions || []);
      setThirst(c.physicalGenerals.thirst || 'Unquenchable thirst for cold water');
      setThermalState(c.physicalGenerals.thermalState || 'Hot');
      setPerspiration(c.physicalGenerals.perspiration || '');
      setSleepAndDreams(c.physicalGenerals.sleepAndDreams || '');
      setTongueExam(c.physicalGenerals.tongueExam || '');
      setStoolUrine(c.physicalGenerals.stoolUrine || '');
    }

    if (c.particularsAndModalities) {
      setLocationOrgans(c.particularsAndModalities.locationOrgans || '');
      setSensation(c.particularsAndModalities.sensation || '');
      setAggravations(c.particularsAndModalities.aggravations || []);
      setAmeliorations(c.particularsAndModalities.ameliorations || []);
      setConcomitants(c.particularsAndModalities.concomitants || '');
    }

    if (c.miasmaticAnalysis) {
      setDominantMiasm(c.miasmaticAnalysis.dominantMiasm || 'Psora');
      setSecondaryMiasm(c.miasmaticAnalysis.secondaryMiasm || 'Sycosis');
      setPsoraWeight(c.miasmaticAnalysis.psoraWeight ?? 60);
      setSycosisWeight(c.miasmaticAnalysis.sycosisWeight ?? 20);
      setSyphilisWeight(c.miasmaticAnalysis.syphilisWeight ?? 10);
      setTubercularWeight(c.miasmaticAnalysis.tubercularWeight ?? 10);
      setMiasmNotes(c.miasmaticAnalysis.notes || '');
    }

    if (c.repertoryNotes) {
      setSelectedRubrics(c.repertoryNotes.selectedRubrics || []);
      setTotalityOfSymptoms(c.repertoryNotes.totalityOfSymptoms || '');
      setDifferentialDiagnosis(c.repertoryNotes.differentialDiagnosis || '');
    }

    setClinicalDiagnosis(c.clinicalDiagnosis || '');
    if (c.medicalHistory) {
      setCaseMedicalHistory({
        chronicConditions: c.medicalHistory.chronicConditions || [],
        pastSurgeries: c.medicalHistory.pastSurgeries || [],
        knownAllergies: c.medicalHistory.knownAllergies || [],
        childhoodIllnesses: c.medicalHistory.childhoodIllnesses || '',
        vaccinationHistory: c.medicalHistory.vaccinationHistory || '',
        familyGeneticHistory: c.medicalHistory.familyGeneticHistory || activePatient?.familyHistory || '',
        habitsAddictions: c.medicalHistory.habitsAddictions || '',
        generalRemarks: c.medicalHistory.generalRemarks || ''
      });
    } else {
      setCaseMedicalHistory(getInitialMedicalHistory(activePatient));
    }
    setHasUnsavedHistoryChanges(false);
    setPrescriptions(c.prescriptions || []);
    setFollowUps(c.followUps || []);
  };

  // Repertorization Scores computation from selected rubrics
  const repertorizationScores = useMemo(() => {
    const scoreMap: Record<string, { marks: number; rubricCount: number }> = {};

    selectedRubrics.forEach((rub) => {
      rub.associatedRemedies.forEach((remedy) => {
        if (!scoreMap[remedy]) {
          scoreMap[remedy] = { marks: 0, rubricCount: 0 };
        }
        scoreMap[remedy].marks += rub.remedyIntensity || 3;
        scoreMap[remedy].rubricCount += 1;
      });
    });

    return Object.entries(scoreMap)
      .map(([remedy, data]) => ({
        remedy,
        marks: data.marks,
        rubricCount: data.rubricCount
      }))
      .sort((a, b) => b.marks - a.marks || b.rubricCount - a.rubricCount);
  }, [selectedRubrics]);

  // Filter available rubrics for picker
  const filteredAvailableRubrics = useMemo(() => {
    return COMMON_RUBRICS.filter(
      (r) =>
        r.rubric.toLowerCase().includes(rubricSearch.toLowerCase()) ||
        r.chapter.toLowerCase().includes(rubricSearch.toLowerCase())
    );
  }, [rubricSearch]);

  // Add Rubric
  const handleAddRubric = (rubric: RepertoryRubric) => {
    if (!selectedRubrics.some((r) => r.id === rubric.id)) {
      setSelectedRubrics([...selectedRubrics, rubric]);
    }
  };

  // Remove Rubric
  const handleRemoveRubric = (id: string) => {
    setSelectedRubrics(selectedRubrics.filter((r) => r.id !== id));
  };

  // Add Prescription Item
  const handleAddRxItem = () => {
    const newRx: PrescriptionItem = {
      id: `rx-${Date.now()}`,
      remedyName: 'Arsenicum Album',
      potency: '30C',
      vehicle: 'Sugar Globules / Pills #30',
      dosage: '4 pills TDS',
      frequency: 'Three times daily (TDS)',
      durationDays: 14,
      instructions: 'Take 30 minutes before meals.'
    };
    setPrescriptions([...prescriptions, newRx]);
  };

  // Remove Rx Item
  const handleRemoveRxItem = (id: string) => {
    setPrescriptions(prescriptions.filter((p) => p.id !== id));
  };

  // Add Follow Up Entry
  const handleAddFollowUp = () => {
    const newFu: FollowUpEntry = {
      id: `fu-${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
      symptomChanges: 'Patient reports steady improvement in vitality and primary complaint.',
      herringsLawAssessment: 'Above downwards (Favorable)',
      vitalEnergy: 'Strong / High',
      prescribedChange: 'Continue current regimen.',
      nextFollowUpDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
      notes: '',
      ...(actor ? { addedBy: actor.uid, addedByName: actor.displayName } : {})
    };
    setFollowUps([newFu, ...followUps]);
  };

  // Save Case Sheet
  const handleSaveCaseSheet = async () => {
    if (!activePatient) return;

    // Tier 2b: Assistant viewing an existing case created by another doctor -> only update followUps!
    if (!canEditFullCase && loadedCase) {
      const updated = cases.map((c) =>
        c.id === loadedCase.id
          ? {
              ...c,
              followUps
            }
          : c
      );
      await saveCases(updated);
      onCasesUpdated(updated);
      showSaveNotice('Follow-up notes saved to case record & synced to server database!');
      return;
    }

    const caseId = currentCaseId || `case-${Date.now()}`;
    const newCaseRecord: CaseRecord = {
      ...(loadedCase || {}),
      id: caseId,
      patientId: activePatient.id,
      patientName: activePatient.name,
      caseDate,
      caseType,
      chiefComplaint: {
        duration,
        onsetDate,
        description,
        causation
      },
      mindDisposition: {
        fearsPhobias,
        anxieties,
        emotionalState,
        angerTemperament,
        memoryConcentration,
        delusionsDreams,
        socialBehavior
      },
      physicalGenerals: {
        appetite,
        cravings,
        aversions,
        thirst,
        thermalState,
        perspiration,
        sleepAndDreams,
        tongueExam,
        stoolUrine
      },
      particularsAndModalities: {
        locationOrgans,
        sensation,
        aggravations,
        ameliorations,
        concomitants
      },
      miasmaticAnalysis: {
        dominantMiasm,
        secondaryMiasm,
        psoraWeight,
        sycosisWeight,
        syphilisWeight,
        tubercularWeight,
        notes: miasmNotes
      },
      repertoryNotes: {
        selectedRubrics,
        differentialDiagnosis,
        totalityOfSymptoms
      },
      clinicalDiagnosis,
      medicalHistory: caseMedicalHistory,
      prescriptions,
      followUps,
      generalDietaryAdvice: 'Avoid raw onions, strong coffee, menthol, or camphor during treatment.',
      ...(!loadedCase && actor
        ? { createdBy: actor.uid, createdByName: actor.displayName, createdByRole: actor.effectiveRole }
        : {})
    };

    let updated: CaseRecord[];
    if (cases.some((c) => c.id === caseId)) {
      updated = cases.map((c) => (c.id === caseId ? newCaseRecord : c));
    } else {
      updated = [newCaseRecord, ...cases];
    }

    await saveCases(updated);
    onCasesUpdated(updated);
    setCurrentCaseId(caseId);

    // Only synchronize medical history back to patient record if actor has edit permission on the patient
    if (onPatientsUpdated && canEditPatientHistory) {
      const legacy = buildLegacyHistoryFields(caseMedicalHistory, activePatient);

      const updatedPatients = patients.map((p) => {
        if (p.id === activePatient.id) {
          return {
            ...p,
            structuredMedicalHistory: caseMedicalHistory,
            medicalHistory: legacy.medicalHistory,
            allergies: legacy.allergies,
            familyHistory: legacy.familyHistory
          };
        }
        return p;
      });
      await savePatients(updatedPatients);
      onPatientsUpdated(updatedPatients);
    }

    setHasUnsavedHistoryChanges(false);
    showSaveNotice('Classical Case Sheet & Prescription saved and synced to server database!');
  };

  // Clinical summary counts for the persistent Chronic Health Conditions & Past Medical History section
  const activeChronicCount = (caseMedicalHistory.chronicConditions || []).filter((c) => c.status === 'Active').length;
  const totalChronicCount = (caseMedicalHistory.chronicConditions || []).length;
  const totalSurgeriesCount = (caseMedicalHistory.pastSurgeries || []).length;
  const totalAllergiesCount = (caseMedicalHistory.knownAllergies || []).length;
  const hasPastNarrative = Boolean(
    caseMedicalHistory.generalRemarks?.trim() ||
    caseMedicalHistory.childhoodIllnesses?.trim() ||
    caseMedicalHistory.vaccinationHistory?.trim() ||
    caseMedicalHistory.familyGeneticHistory?.trim() ||
    caseMedicalHistory.habitsAddictions?.trim() ||
    activePatient?.medicalHistory?.trim()
  );

  return (
    <div className="space-y-6 pb-16">
      {saveNotice && (
        <div className="fixed top-20 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-xl border border-slate-700 flex items-center gap-2 text-xs font-semibold animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{saveNotice}</span>
        </div>
      )}

      {/* Patient Selector & Case Banner */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 w-full md:w-auto">
          <div className="w-full sm:w-72">
            <PatientSearchLookup
              id="select-case-patient"
              patients={patients}
              selectedPatientId={selectedPatientId}
              onSelectPatient={(p) => {
                setSelectedPatientId(p.id);
                setCurrentCaseId('');
              }}
              label="Select Patient File (Search)"
              compact={true}
            />
          </div>

          <div className="hidden lg:block border-l border-slate-200 h-10 pl-3">
            <span className="text-[11px] uppercase font-bold text-slate-400 block">Chief Complaint</span>
            <span className="text-xs font-semibold text-slate-800 line-clamp-1 max-w-sm">
              {activePatient?.chiefComplaints || 'No complaints logged.'}
            </span>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center flex-wrap gap-2 w-full md:w-auto justify-end">
          {patientCases.length > 0 && (
            <select
              value={currentCaseId}
              onChange={(e) => {
                if (!e.target.value) {
                  handleStartNewCase();
                  return;
                }
                const found = patientCases.find((c) => c.id === e.target.value);
                if (found) handleLoadCase(found);
              }}
              className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold px-3 py-2 rounded-xl transition"
            >
              <option value="">New / Load Past Case ({patientCases.length})...</option>
              {patientCases.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.caseDate} - {c.clinicalDiagnosis || c.caseType}
                </option>
              ))}
            </select>
          )}

          {currentCaseId && (
            <button
              type="button"
              onClick={handleStartNewCase}
              className="inline-flex items-center space-x-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Case</span>
            </button>
          )}

          <button
            id="btn-save-case-sheet"
            onClick={handleSaveCaseSheet}
            className="inline-flex items-center space-x-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-md transition active:scale-95 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{canEditFullCase ? 'Save Case Sheet' : 'Save Follow-up Notes'}</span>
          </button>
        </div>
      </div>

      {/* Persistent Patient Chronic Health Conditions & Past Medical History Snapshot (Visible across all tabs) */}
      {activePatient && (
        <section
          aria-label="Chronic Health Conditions and Past Medical History Summary"
          className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden"
        >
          <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <Stethoscope className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center flex-wrap gap-2">
                  <h2 className="text-sm font-bold text-slate-900">
                    Chronic Health Conditions &amp; Past Medical History — {activePatient.name}
                  </h2>
                  {hasUnsavedHistoryChanges && (
                    <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                      Unsaved Edits
                    </span>
                  )}
                </div>
                <div className="flex items-center flex-wrap gap-2 mt-1 text-[11px] font-semibold text-slate-600">
                  <span className="inline-flex items-center gap-1 text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                    <Activity className="w-3 h-3" />
                    {totalChronicCount} Chronic Condition{totalChronicCount === 1 ? '' : 's'}
                    {activeChronicCount > 0 ? ` (${activeChronicCount} Active)` : ''}
                  </span>
                  <span className="inline-flex items-center gap-1 text-indigo-800 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-md">
                    <Scissors className="w-3 h-3" />
                    {totalSurgeriesCount} Past Surger{totalSurgeriesCount === 1 ? 'y' : 'ies'}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border ${
                      totalAllergiesCount > 0
                        ? 'text-rose-800 bg-rose-50 border-rose-200'
                        : 'text-slate-600 bg-slate-100 border-slate-200'
                    }`}
                  >
                    <ShieldAlert className="w-3 h-3" />
                    {totalAllergiesCount} Known Allerg{totalAllergiesCount === 1 ? 'y' : 'ies'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center flex-wrap gap-2">
              {hasUnsavedHistoryChanges && (canEditPatientHistory || (loadedCase && canEditFullCase)) && (
                <button
                  type="button"
                  disabled={isSavingHistory}
                  onClick={handleSavePatientMedicalHistory}
                  className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white px-3 py-1.5 rounded-xl text-xs font-bold shadow-xs transition cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSavingHistory ? 'Saving...' : 'Save History to Profile'}</span>
                </button>
              )}

              {canEditFullCase && (
                <button
                  type="button"
                  onClick={() => jumpToHistorySection('conditions')}
                  className="inline-flex items-center gap-1.5 bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Record / Edit History</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsHistoryOverviewExpanded((prev) => !prev)}
                className="inline-flex items-center gap-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer"
              >
                <span>{isHistoryOverviewExpanded ? 'Hide Summary' : 'Show Summary'}</span>
                {isHistoryOverviewExpanded ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          {isHistoryOverviewExpanded && (
            <div className="p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 bg-white">
              {/* Left Column: Chronic Health Conditions */}
              <div className="lg:col-span-6 p-3.5 rounded-xl bg-slate-50/70 border border-slate-200/80 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Chronic Health Conditions</span>
                  </h3>
                  {canEditFullCase && (
                    <button
                      type="button"
                      onClick={() => jumpToHistorySection('conditions')}
                      className="text-[11px] font-bold text-emerald-700 hover:text-emerald-900 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add Condition</span>
                    </button>
                  )}
                </div>

                {totalChronicCount === 0 ? (
                  <div className="py-3 px-3 rounded-lg border border-dashed border-slate-300 bg-white text-xs text-slate-500 flex items-center justify-between gap-2">
                    <span>No chronic health conditions recorded yet for {activePatient.name}.</span>
                    {canEditFullCase && (
                      <button
                        type="button"
                        onClick={() => jumpToHistorySection('conditions')}
                        className="text-emerald-700 font-bold hover:underline shrink-0 cursor-pointer"
                      >
                        Record now
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                    {caseMedicalHistory.chronicConditions.map((cond) => {
                      const statusClasses =
                        cond.status === 'Active'
                          ? 'bg-rose-100 text-rose-800 border-rose-200'
                          : cond.status === 'Managed'
                          ? 'bg-sky-100 text-sky-800 border-sky-200'
                          : 'bg-emerald-100 text-emerald-800 border-emerald-200';
                      return (
                        <div
                          key={cond.id}
                          className="p-2.5 rounded-lg bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-start justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center flex-wrap gap-1.5">
                              <span className="text-xs font-bold text-slate-900">{cond.condition}</span>
                              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${statusClasses}`}>
                                {cond.status}
                              </span>
                              {cond.diagnosedYear && (
                                <span className="text-[10px] font-semibold text-slate-500">
                                  Since {cond.diagnosedYear}
                                </span>
                              )}
                            </div>
                            {cond.treatmentOrMedication && (
                              <p className="text-[11px] text-slate-600 mt-0.5">
                                <span className="font-semibold text-slate-700">Treatment/Meds:</span>{' '}
                                {cond.treatmentOrMedication}
                              </p>
                            )}
                            {cond.notes && (
                              <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{cond.notes}</p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Right Column: Past Medical History & Clinical Background */}
              <div className="lg:col-span-6 p-3.5 rounded-xl bg-slate-50/70 border border-slate-200/80 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Past Medical History &amp; Risk Notes</span>
                  </h3>
                  {canEditFullCase && (
                    <button
                      type="button"
                      onClick={() => jumpToHistorySection('additional')}
                      className="text-[11px] font-bold text-indigo-700 hover:text-indigo-900 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Update History</span>
                    </button>
                  )}
                </div>

                {totalSurgeriesCount === 0 && totalAllergiesCount === 0 && !hasPastNarrative ? (
                  <div className="py-3 px-3 rounded-lg border border-dashed border-slate-300 bg-white text-xs text-slate-500 flex items-center justify-between gap-2">
                    <span>No past medical history, surgeries, or hereditary notes recorded yet.</span>
                    {canEditFullCase && (
                      <button
                        type="button"
                        onClick={() => jumpToHistorySection('additional')}
                        className="text-indigo-700 font-bold hover:underline shrink-0 cursor-pointer"
                      >
                        Add history
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2 text-xs max-h-44 overflow-y-auto pr-1">
                    {/* Known Allergies Alert Row */}
                    {totalAllergiesCount > 0 && (
                      <div className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-950">
                        <span className="font-bold text-[11px] uppercase tracking-wide text-rose-700 flex items-center gap-1 mb-1">
                          <AlertTriangle className="w-3 h-3" />
                          Allergy Alerts
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {caseMedicalHistory.knownAllergies.map((a) => (
                            <span
                              key={a.id}
                              className="text-[11px] font-semibold bg-white border border-rose-200 text-rose-900 px-2 py-0.5 rounded-md"
                            >
                              {a.allergen} ({a.severity})
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Past Surgeries Row */}
                    {totalSurgeriesCount > 0 && (
                      <div className="p-2 rounded-lg bg-white border border-slate-200">
                        <span className="font-bold text-[11px] text-slate-700 block mb-1">
                          Past Surgeries &amp; Procedures
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {caseMedicalHistory.pastSurgeries.map((s) => (
                            <span
                              key={s.id}
                              className="text-[11px] font-medium bg-indigo-50 text-indigo-900 border border-indigo-200 px-2 py-0.5 rounded-md"
                            >
                              {s.procedure}
                              {s.year ? ` (${s.year})` : ''}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Past Medical Narrative / Hospitalizations */}
                    {(caseMedicalHistory.generalRemarks?.trim() || activePatient.medicalHistory?.trim()) && (
                      <div className="p-2 rounded-lg bg-white border border-slate-200">
                        <span className="font-bold text-[11px] text-slate-700 block">
                          Past Medical History &amp; Hospitalizations
                        </span>
                        <p className="text-[11px] text-slate-600 mt-0.5 whitespace-pre-line">
                          {caseMedicalHistory.generalRemarks?.trim() || activePatient.medicalHistory}
                        </p>
                      </div>
                    )}

                    {/* Childhood / Vaccination / Family Notes */}
                    {(caseMedicalHistory.childhoodIllnesses?.trim() ||
                      caseMedicalHistory.vaccinationHistory?.trim() ||
                      caseMedicalHistory.familyGeneticHistory?.trim() ||
                      caseMedicalHistory.habitsAddictions?.trim()) && (
                      <div className="p-2 rounded-lg bg-white border border-slate-200 space-y-1 text-[11px] text-slate-600">
                        {caseMedicalHistory.childhoodIllnesses?.trim() && (
                          <p>
                            <span className="font-bold text-slate-700">Childhood Illnesses:</span>{' '}
                            {caseMedicalHistory.childhoodIllnesses}
                          </p>
                        )}
                        {caseMedicalHistory.vaccinationHistory?.trim() && (
                          <p>
                            <span className="font-bold text-slate-700">Vaccination / Vaccinosis:</span>{' '}
                            {caseMedicalHistory.vaccinationHistory}
                          </p>
                        )}
                        {caseMedicalHistory.familyGeneticHistory?.trim() && (
                          <p>
                            <span className="font-bold text-slate-700">Family / Genetic History:</span>{' '}
                            {caseMedicalHistory.familyGeneticHistory}
                          </p>
                        )}
                        {caseMedicalHistory.habitsAddictions?.trim() && (
                          <p>
                            <span className="font-bold text-slate-700">Habits / Lifestyle:</span>{' '}
                            {caseMedicalHistory.habitsAddictions}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Assistant Read-Only Protection Banner when viewing another doctor's case */}
      {!canEditFullCase && loadedCase && (
        <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-950">
          <div className="flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Protected Case Record (Created by {loadedCase.createdByName || 'Head Doctor'})</span>
              <p className="text-[11px] text-amber-800 mt-0.5">
                Original case details in Tabs 1–7 are read-only for Assistant Doctors. You can add new follow-ups in{' '}
                <strong>Tab 8 (Follow-up)</strong> or click <strong>New Case</strong> to start a fresh record.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('followup')}
            className="px-3 py-1.5 bg-amber-700 hover:bg-amber-800 text-white rounded-xl font-bold text-[11px] transition shrink-0 cursor-pointer"
          >
            Go to Follow-up Tab
          </button>
        </div>
      )}

      {/* Case Sheet Tabs Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-2 shadow-xs flex overflow-x-auto space-x-1 scrollbar-none">
        {[
          {
            id: 'history',
            label: '1. Chronic Conditions & Medical History',
            icon: FileHeart,
            badge:
              totalAllergiesCount > 0
                ? `${totalChronicCount} Chronic · ${totalAllergiesCount} Allergy`
                : totalChronicCount > 0
                ? `${totalChronicCount} Chronic`
                : undefined,
            badgeTone: totalAllergiesCount > 0 ? 'bg-rose-500 text-white' : 'bg-emerald-700 text-white'
          },
          { id: 'mind', label: '2. Mind & Disposition', icon: Brain },
          { id: 'generals', label: '3. Physical Generals', icon: Thermometer },
          { id: 'particulars', label: '4. Particulars & Modalities', icon: Activity },
          { id: 'miasm', label: '5. Miasmatic Analysis', icon: Layers },
          { id: 'repertory', label: '6. Repertory & Rubrics', icon: Search },
          { id: 'prescription', label: '7. Prescription (Similimum)', icon: Pill },
          { id: 'followup', label: '8. Follow-up & Herring\'s Law', icon: RotateCcw }
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`whitespace-nowrap inline-flex items-center space-x-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                isActive
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              {tab.badge && (
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ml-1 ${tab.badgeTone || 'bg-rose-500 text-white'}`}>
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Presenting Complaints + Dedicated Chronic Health Conditions & Past Medical History */}
      {activeTab === 'history' && (
        <div className="space-y-5 animate-in fade-in">
          {/* Chief Complaint Brief Bar */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base font-bold text-slate-900">Presenting Chief Complaints &amp; Aetiology</h3>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-slate-500">Case Type:</span>
                <select
                  disabled={!canEditFullCase}
                  value={caseType}
                  onChange={(e) => setCaseType(e.target.value as any)}
                  className="bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1 font-bold text-slate-800 disabled:opacity-70"
                >
                  <option value="Chronic">Chronic Case</option>
                  <option value="Acute">Acute Case</option>
                  <option value="Follow-up">Follow-up Review</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 text-xs">
              <div className="md:col-span-8">
                <label className="block font-bold text-slate-700 mb-1">Chief Complaint Description *</label>
                <textarea
                  rows={2}
                  disabled={!canEditFullCase}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Primary illness, active symptoms, sensation, anatomical location..."
                  className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-medium disabled:opacity-75"
                />
              </div>

              <div className="md:col-span-4 space-y-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Duration of Complaints</label>
                  <input
                    type="text"
                    disabled={!canEditFullCase}
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    placeholder="e.g. 6 months, 4 years"
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl font-medium disabled:opacity-75"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Aetiology / Exciting Cause</label>
                  <input
                    type="text"
                    disabled={!canEditFullCase}
                    value={causation}
                    onChange={(e) => setCausation(e.target.value)}
                    placeholder="e.g. Grief, damp cold, vaccination, anger"
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl font-medium disabled:opacity-75"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Dedicated Section: Chronic Health Conditions & Past Medical History */}
          <section
            id="dedicated-chronic-past-history"
            className="bg-white rounded-2xl border border-emerald-200/80 shadow-xs overflow-hidden"
          >
            {/* Section Header */}
            <div className="px-5 py-4 bg-emerald-50/70 border-b border-emerald-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <FileHeart className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Chronic Health Conditions &amp; Past Medical History
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Dedicated longitudinal clinical record for{' '}
                    <span className="font-bold text-slate-800">{activePatient?.name || 'Selected Patient'}</span> —
                    document ongoing chronic diseases, past illnesses, surgeries, hospitalizations, allergies, and hereditary tendencies.
                  </p>
                </div>
              </div>

              <div className="flex items-center flex-wrap gap-2">
                {canEditFullCase && (canEditPatientHistory || loadedCase) && (
                  <button
                    type="button"
                    disabled={isSavingHistory}
                    onClick={handleSavePatientMedicalHistory}
                    className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white px-3.5 py-2 rounded-xl text-xs font-bold shadow-xs transition cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{isSavingHistory ? 'Saving...' : 'Save History to Patient Profile'}</span>
                  </button>
                )}
                {!canEditFullCase && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-100 text-amber-900 text-xs font-bold border border-amber-200">
                    <Lock className="w-3.5 h-3.5" />
                    <span>Read-only View</span>
                  </span>
                )}
              </div>
            </div>

            {/* Direct Narrative Past Medical History & Family Predisposition Recorder */}
            <div className="p-5 border-b border-slate-200 bg-slate-50/40 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Past Medical History Summary &amp; Hereditary Background</span>
                </h4>
                <span className="text-[11px] text-slate-500">
                  Syncs with both this case sheet and the patient&apos;s permanent medical profile
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Past Medical History, Prior Illnesses &amp; Hospitalizations
                  </label>
                  <textarea
                    rows={3}
                    disabled={!canEditFullCase}
                    value={caseMedicalHistory.generalRemarks || ''}
                    onChange={(e) =>
                      handleMedicalHistoryChange({
                        ...caseMedicalHistory,
                        generalRemarks: e.target.value
                      })
                    }
                    placeholder="Record major past illnesses (typhoid, jaundice, pneumonia, tuberculosis), hospitalizations, suppressed skin eruptions, prolonged steroid/antibiotic use, or trauma..."
                    className="w-full p-2.5 bg-white border border-slate-300 rounded-xl font-medium focus:ring-2 focus:ring-emerald-500 disabled:opacity-75"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Family &amp; Genetic Medical History (Constitutional Background)
                  </label>
                  <textarea
                    rows={3}
                    disabled={!canEditFullCase}
                    value={caseMedicalHistory.familyGeneticHistory || ''}
                    onChange={(e) =>
                      handleMedicalHistoryChange({
                        ...caseMedicalHistory,
                        familyGeneticHistory: e.target.value
                      })
                    }
                    placeholder="Record family history of diabetes, hypertension, asthma, thyroid disorders, malignancy, autoimmune disease, or mental illness..."
                    className="w-full p-2.5 bg-white border border-slate-300 rounded-xl font-medium focus:ring-2 focus:ring-emerald-500 disabled:opacity-75"
                  />
                </div>
              </div>
            </div>

            {/* Structured Chronic Conditions, Past Surgeries, Allergies & Childhood/Vaccination Manager */}
            <div className="p-5">
              <StructuredMedicalHistoryManager
                title="Structured Chronic Conditions, Surgeries, Allergies & Developmental History"
                subtitle={`Add, edit, or review itemized chronic conditions and past medical records for ${activePatient?.name || 'Selected Patient'}`}
                history={caseMedicalHistory}
                onChange={handleMedicalHistoryChange}
                readOnly={!canEditFullCase}
                activeSubTab={historySubTab}
                onSubTabChange={setHistorySubTab}
              />
            </div>
          </section>
        </div>
      )}

      {/* Tab 1: Mind & Disposition */}
      {activeTab === 'mind' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-6 animate-in fade-in">
          <div className="flex items-center space-x-2 pb-3 border-b border-slate-100">
            <Brain className="w-5 h-5 text-emerald-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900">Mind, Mental State & Disposition</h2>
              <p className="text-xs text-slate-500">
                Emotional triggers, core fears, intellectual faculties, anger response, and behavioral traits
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Fears & Phobias</label>
              <textarea
                rows={3}
                placeholder="Fears (Darkness, robbers, high places, thunderstorms, death, illness, crowds, disease)..."
                value={fearsPhobias}
                onChange={(e) => setFearsPhobias(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Anxieties & Anticipation</label>
              <textarea
                rows={3}
                placeholder="Anticipatory anxiety (stage fright, exam stress, health of family members, financial ruin)..."
                value={anxieties}
                onChange={(e) => setAnxieties(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Emotional State & Consolation Reaction</label>
              <textarea
                rows={3}
                placeholder="Weeps easily vs. Bottled grief? Reaction to consolation: Does sympathy soothe (< Pulsatilla) or irritate (< Nat Mur)?"
                value={emotionalState}
                onChange={(e) => setEmotionalState(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Anger & Temperament</label>
              <textarea
                rows={3}
                placeholder="Quick violent temper (Nux Vom), silent brooding resentment (Staphysagria), snappish irritability (Chamomilla)..."
                value={angerTemperament}
                onChange={(e) => setAngerTemperament(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Memory, Concentration & Orderliness</label>
              <textarea
                rows={3}
                placeholder="Fastidious & perfectionist (Arsenic), absent-minded, brain fag, memory weakness for names or words..."
                value={memoryConcentration}
                onChange={(e) => setMemoryConcentration(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Dreams & Delusions</label>
              <textarea
                rows={3}
                placeholder="Recurring dreams (thieves, water, flying, dead relatives, snakes, falling, uncompleted work)..."
                value={delusionsDreams}
                onChange={(e) => setDelusionsDreams(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Physical Generals */}
      {activeTab === 'generals' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-6 animate-in fade-in">
          <div className="flex items-center space-x-2 pb-3 border-b border-slate-100">
            <Thermometer className="w-5 h-5 text-emerald-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900">Physical Generals & Thermal State</h2>
              <p className="text-xs text-slate-500">
                Thermals, thirst pattern, cravings/aversions, perspiration characteristics, sleep positions
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-xs">
            {/* Thermal State Selector */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
              <label className="block font-bold text-slate-800 mb-2">Thermal State *</label>
              <div className="space-y-2">
                {[
                  { id: 'Chilly', desc: 'Sensitive to cold drafts, wraps up warmly' },
                  { id: 'Hot', desc: 'Uncovers feet, desires cool breeze & open air' },
                  { id: 'Ambithermal', desc: 'Sensitive to both extremes of heat & cold' }
                ].map((t) => (
                  <label
                    key={t.id}
                    className={`flex items-center space-x-2.5 p-2.5 rounded-lg border cursor-pointer transition ${
                      thermalState === t.id
                        ? 'bg-emerald-100 border-emerald-500 text-emerald-950 font-bold'
                        : 'bg-white border-slate-200 hover:bg-slate-100 text-slate-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="thermal"
                      value={t.id}
                      checked={thermalState === t.id}
                      onChange={() => setThermalState(t.id as any)}
                      className="text-emerald-600"
                    />
                    <div>
                      <span className="block">{t.id}</span>
                      <span className="text-[10px] font-normal text-slate-500">{t.desc}</span>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Thirst Pattern */}
            <div className="md:col-span-2 p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
              <label className="block font-bold text-slate-800">Thirst Pattern *</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {[
                  'Thirstless',
                  'Thirst for small quantities frequently',
                  'Thirst for large quantities at long intervals',
                  'Thirst for chilled/ice-cold water',
                  'Thirst for warm water/drinks',
                  'Unquenchable thirst'
                ].map((th) => (
                  <button
                    key={th}
                    type="button"
                    onClick={() => setThirst(th as any)}
                    className={`p-2 rounded-lg text-left text-xs transition border ${
                      thirst === th
                        ? 'bg-emerald-600 text-white font-bold border-emerald-700 shadow-xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {th}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Cravings & Aversions */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <label className="block font-bold text-slate-800">Food Cravings (Desires)</label>
              <div className="flex flex-wrap gap-1.5">
                {['Sweets', 'Salt', 'Spicy', 'Sour / Pickles', 'Eggs (Boiled)', 'Fat / Butter', 'Milk', 'Ice Cream', 'Chalk / Soil', 'Warm Tea'].map((c) => {
                  const isSelected = cravings.includes(c);
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        setCravings(isSelected ? cravings.filter((x) => x !== c) : [...cravings, c]);
                      }}
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold transition border ${
                        isSelected
                          ? 'bg-emerald-600 text-white border-emerald-700'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {isSelected ? '✓ ' : '+ '}
                      {c}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <label className="block font-bold text-slate-800">Food Aversions (Dislikes)</label>
              <div className="flex flex-wrap gap-1.5">
                {['Meat', 'Fatty food', 'Milk', 'Bread', 'Sweets', 'Coffee', 'Vegetables', 'Eggs', 'Garlic / Onion'].map((a) => {
                  const isSelected = aversions.includes(a);
                  return (
                    <button
                      key={a}
                      type="button"
                      onClick={() => {
                        setAversions(isSelected ? aversions.filter((x) => x !== a) : [...aversions, a]);
                      }}
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold transition border ${
                        isSelected
                          ? 'bg-rose-600 text-white border-rose-700'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {isSelected ? '✓ ' : '+ '}
                      {a}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Perspiration, Tongue, Sleep */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Perspiration (Sweat)</label>
              <textarea
                rows={3}
                placeholder="Location (head, palms, feet), odor (offensive, sour, sweetish), staining (yellow, stiffening)..."
                value={perspiration}
                onChange={(e) => setPerspiration(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Tongue Appearance</label>
              <textarea
                rows={3}
                placeholder="Clean, mapped, white coated, yellow thick posterior, red triangular tip (Rhus Tox), flabby with tooth imprints (Merc)..."
                value={tongueExam}
                onChange={(e) => setTongueExam(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Sleep Pattern & Position</label>
              <textarea
                rows={3}
                placeholder="Position (on abdomen [Medo], on back, on right side), wakes at 3 AM (Nux), snoring, restless legs..."
                value={sleepAndDreams}
                onChange={(e) => setSleepAndDreams(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl"
              />
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Particulars & Modalities */}
      {activeTab === 'particulars' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-6 animate-in fade-in">
          <div className="flex items-center space-x-2 pb-3 border-b border-slate-100">
            <Activity className="w-5 h-5 text-emerald-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900">Particulars, Sensations & Modalities</h2>
              <p className="text-xs text-slate-500">
                Location, exact character of sensation, Aggravations (&lt;) and Ameliorations (&gt;)
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Location & Direction of Extension</label>
              <input
                type="text"
                placeholder="e.g. Right hypochondrium radiating to back, left tonsil to right"
                value={locationOrgans}
                onChange={(e) => setLocationOrgans(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Sensation (Character of Pain)</label>
              <input
                type="text"
                placeholder="Burning like fire, stitching, throbbing, bruised as if beaten, tingling"
                value={sensation}
                onChange={(e) => setSensation(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl"
              />
            </div>
          </div>

          {/* Modalities: Aggravations & Ameliorations */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
            <div className="p-4 bg-rose-50/60 rounded-xl border border-rose-200 space-y-3">
              <label className="block font-bold text-rose-900 flex items-center space-x-1">
                <span>Aggravations (&lt; Worse from)</span>
              </label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Morning on waking', '4 PM to 8 PM', 'Midnight (1-2 AM)', 'Cold dry air', 
                  'Damp rainy weather', 'First movement', 'Slightest touch', 'Eating / after meals', 
                  'Warm room', 'Bright sunshine / 10 AM', 'Consolation', 'Lying on painful side'
                ].map((agg) => {
                  const isSelected = aggravations.includes(agg);
                  return (
                    <button
                      key={agg}
                      type="button"
                      onClick={() => {
                        setAggravations(isSelected ? aggravations.filter((x) => x !== agg) : [...aggravations, agg]);
                      }}
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold transition border ${
                        isSelected
                          ? 'bg-rose-700 text-white border-rose-800'
                          : 'bg-white text-rose-700 border-rose-200 hover:bg-rose-100'
                      }`}
                    >
                      {isSelected ? '✓ ' : '+ '}
                      {agg}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-4 bg-emerald-50/60 rounded-xl border border-emerald-200 space-y-3">
              <label className="block font-bold text-emerald-900 flex items-center space-x-1">
                <span>Ameliorations (&gt; Better from)</span>
              </label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Warm applications / heat', 'Open fresh cool air', 'Absolute rest', 'Continued motion', 
                  'Hard pressure', 'Lying on painful side', 'Cold drinks', 'Warm drinks & soup', 
                  'Bending double', 'Dark quiet room', 'Gentle massage', 'Unbroken nap'
                ].map((amel) => {
                  const isSelected = ameliorations.includes(amel);
                  return (
                    <button
                      key={amel}
                      type="button"
                      onClick={() => {
                        setAmeliorations(isSelected ? ameliorations.filter((x) => x !== amel) : [...ameliorations, amel]);
                      }}
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold transition border ${
                        isSelected
                          ? 'bg-emerald-700 text-white border-emerald-800'
                          : 'bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                      }`}
                    >
                      {isSelected ? '✓ ' : '+ '}
                      {amel}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1 text-xs">Concomitant Symptoms</label>
            <textarea
              rows={2}
              placeholder="Unrelated symptoms accompanying the main complaint (e.g. headache with cold extremities or profuse urination)..."
              value={concomitants}
              onChange={(e) => setConcomitants(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs"
            />
          </div>
        </div>
      )}

      {/* Tab 4: Miasmatic Analysis */}
      {activeTab === 'miasm' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-6 animate-in fade-in">
          <div className="flex items-center space-x-2 pb-3 border-b border-slate-100">
            <Layers className="w-5 h-5 text-emerald-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900">Miasmatic Spectrum & Weightage Analysis</h2>
              <p className="text-xs text-slate-500">
                Evaluation of underlying chronic miasms: Psora (functional/sensory), Sycosis (overgrowth/incoordination), Syphilis (ulceration/destruction), Tubercular (changeability/suppression)
              </p>
            </div>
          </div>

          {/* Miasm Selection Badges */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Dominant Fundamental Miasm</label>
              <select
                value={dominantMiasm}
                onChange={(e) => setDominantMiasm(e.target.value as any)}
                className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold text-emerald-900"
              >
                <option value="Psora">Psora (Functional disturbance, itching, hypersensitivity)</option>
                <option value="Sycosis">Sycosis (Excess, hypertrophy, indurations, warts, secrecy)</option>
                <option value="Syphilis">Syphilis (Destruction, ulceration, deep tissue degeneration)</option>
                <option value="Tubercular">Tubercular (Rapid emaciation, changeability, chest vulnerability)</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Secondary / Co-existing Miasm</label>
              <select
                value={secondaryMiasm}
                onChange={(e) => setSecondaryMiasm(e.target.value as any)}
                className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-800"
              >
                <option value="Psora">Psora</option>
                <option value="Sycosis">Sycosis</option>
                <option value="Syphilis">Syphilis</option>
                <option value="Tubercular">Tubercular</option>
              </select>
            </div>
          </div>

          {/* Miasmatic Weightage Sliders */}
          <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-4">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Miasmatic Breakdown (%)</h3>

            <div className="space-y-3 text-xs">
              <div>
                <div className="flex justify-between font-bold text-emerald-800 mb-1">
                  <span>Psora: {psoraWeight}%</span>
                  <span className="text-[10px] text-slate-500 font-normal">Sensory hyperesthesia, functional nervousness</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={psoraWeight}
                  onChange={(e) => setPsoraWeight(Number(e.target.value))}
                  className="w-full accent-emerald-600"
                />
              </div>

              <div>
                <div className="flex justify-between font-bold text-blue-800 mb-1">
                  <span>Sycosis: {sycosisWeight}%</span>
                  <span className="text-[10px] text-slate-500 font-normal">Overgrowth, joint stiffness, suspiciousness</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={sycosisWeight}
                  onChange={(e) => setSycosisWeight(Number(e.target.value))}
                  className="w-full accent-blue-600"
                />
              </div>

              <div>
                <div className="flex justify-between font-bold text-rose-800 mb-1">
                  <span>Syphilis: {syphilisWeight}%</span>
                  <span className="text-[10px] text-slate-500 font-normal">Deep bone pains &lt; night, destructive tendencies</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={syphilisWeight}
                  onChange={(e) => setSyphilisWeight(Number(e.target.value))}
                  className="w-full accent-rose-600"
                />
              </div>

              <div>
                <div className="flex justify-between font-bold text-amber-800 mb-1">
                  <span>Tubercular: {tubercularWeight}%</span>
                  <span className="text-[10px] text-slate-500 font-normal">Frequent relapsing colds, cosmopolitan nature</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={tubercularWeight}
                  onChange={(e) => setTubercularWeight(Number(e.target.value))}
                  className="w-full accent-amber-600"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1 text-xs">Miasmatic Clinical Evaluation Notes</label>
            <textarea
              rows={3}
              placeholder="Clinical reasoning behind the selected miasmatic assessment..."
              value={miasmNotes}
              onChange={(e) => setMiasmNotes(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs"
            />
          </div>
        </div>
      )}

      {/* Tab 5: Repertory & Rubrics */}
      {activeTab === 'repertory' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-6 animate-in fade-in">
          <div className="flex items-center space-x-2 pb-3 border-b border-slate-100">
            <Search className="w-5 h-5 text-emerald-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900">Classical Repertory & Rubric Analysis</h2>
              <p className="text-xs text-slate-500">
                Pick rubrics to calculate mathematical totality scores across Kent, Boenninghausen, and Boericke repertories
              </p>
            </div>
          </div>

          {/* Rubric Browser & Selected Rubrics Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Rubric Browser (6 cols) */}
            <div className="lg:col-span-6 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">Repertory Rubric Bank</span>
                <span className="text-[11px] text-slate-500">{filteredAvailableRubrics.length} Available</span>
              </div>

              <input
                type="text"
                placeholder="Search rubrics (e.g. Grief, Sun, Salt, Chilly, Motion)..."
                value={rubricSearch}
                onChange={(e) => setRubricSearch(e.target.value)}
                className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
              />

              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {filteredAvailableRubrics.map((r) => {
                  const isSelected = selectedRubrics.some((sr) => sr.id === r.id);
                  return (
                    <div
                      key={r.id}
                      className="p-3 bg-slate-50 hover:bg-emerald-50/50 rounded-xl border border-slate-200 flex items-center justify-between text-xs transition"
                    >
                      <div className="space-y-0.5">
                        <span className="font-semibold text-slate-900 block">{r.rubric}</span>
                        <span className="text-[10px] text-slate-500">
                          Chapter: <span className="font-medium text-emerald-800">{r.chapter}</span> &bull; {r.associatedRemedies.length} remedies
                        </span>
                      </div>
                      <button
                        onClick={() => (isSelected ? handleRemoveRubric(r.id) : handleAddRubric(r))}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition shrink-0 ${
                          isSelected
                            ? 'bg-rose-100 text-rose-700 hover:bg-rose-200'
                            : 'bg-emerald-600 text-white hover:bg-emerald-700'
                        }`}
                      >
                        {isSelected ? 'Remove' : '+ Add'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: Selected Rubrics & Repertorization Scoreboard (6 cols) */}
            <div className="lg:col-span-6 space-y-4">
              <div className="bg-emerald-950 text-white p-4 rounded-2xl space-y-3">
                <div className="flex items-center justify-between border-b border-emerald-800/80 pb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                    Repertorization Totality Scoreboard
                  </span>
                  <span className="text-[11px] text-slate-400">{selectedRubrics.length} Rubrics Evaluated</span>
                </div>

                <div className="space-y-2 max-h-48 overflow-y-auto pr-1 text-xs">
                  {repertorizationScores.slice(0, 6).map((item, idx) => (
                    <div key={item.remedy} className="flex items-center justify-between p-2 bg-emerald-900/60 rounded-lg">
                      <span className="font-bold text-slate-100">
                        {idx + 1}. {item.remedy}
                      </span>
                      <div className="flex items-center space-x-2">
                        <span className="text-[11px] text-emerald-300 font-medium">
                          {item.rubricCount}/{selectedRubrics.length} rubrics
                        </span>
                        <span className="font-bold text-white bg-emerald-700 px-2 py-0.5 rounded">
                          {item.marks} pts
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Totality & Clinical Summary Inputs */}
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Totality of Symptoms Formulation</label>
                  <textarea
                    rows={2}
                    value={totalityOfSymptoms}
                    onChange={(e) => setTotalityOfSymptoms(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Differential Diagnosis & Clinical Notes</label>
                  <input
                    type="text"
                    value={differentialDiagnosis}
                    onChange={(e) => setDifferentialDiagnosis(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 6: Prescription (Similimum) Builder */}
      {activeTab === 'prescription' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-6 animate-in fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="flex items-center space-x-2">
              <Pill className="w-5 h-5 text-emerald-600" />
              <div>
                <h2 className="text-base font-bold text-slate-900">Classical Prescription Builder (Similimum)</h2>
                <p className="text-xs text-slate-500">
                  Select remedy, potency scale (Centisimal / LM / Mother Tincture), dispensing vehicle, and dosage
                </p>
              </div>
            </div>

            <button
              id="btn-add-rx-item"
              onClick={handleAddRxItem}
              className="inline-flex items-center space-x-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 rounded-xl text-xs font-bold transition self-start"
            >
              <Plus className="w-4 h-4" />
              <span>Add Remedy / Placebo</span>
            </button>
          </div>

          {/* Rx Items List */}
          <div className="space-y-4">
            {prescriptions.map((rx, idx) => (
              <div key={rx.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800 text-xs">
                    Remedy #{idx + 1}
                  </span>
                  <button
                    onClick={() => handleRemoveRxItem(rx.id)}
                    className="text-slate-400 hover:text-rose-600 p-1 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Remedy Name *</label>
                    <input
                      type="text"
                      list="common-remedies-list"
                      value={rx.remedyName}
                      onChange={(e) => {
                        const updated = prescriptions.map((p) => (p.id === rx.id ? { ...p, remedyName: e.target.value } : p));
                        setPrescriptions(updated);
                      }}
                      className="w-full p-2 bg-white border border-slate-300 rounded-lg font-bold text-emerald-950"
                    />
                    <datalist id="common-remedies-list">
                      {COMMON_REMEDIES.map((rem) => (
                        <option key={rem.name} value={rem.name} />
                      ))}
                      <option value="Placebo (Sac Lac)" />
                      <option value="Arnica Montana" />
                      <option value="Aconitum Napellus" />
                      <option value="Belladonna" />
                      <option value="Bryonia Alba" />
                    </datalist>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Potency Scale *</label>
                    <select
                      value={rx.potency}
                      onChange={(e) => {
                        const updated = prescriptions.map((p) => (p.id === rx.id ? { ...p, potency: e.target.value as any } : p));
                        setPrescriptions(updated);
                      }}
                      className="w-full p-2 bg-white border border-slate-300 rounded-lg font-medium"
                    >
                      {POTENCY_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Dispensing Vehicle</label>
                    <select
                      value={rx.vehicle}
                      onChange={(e) => {
                        const updated = prescriptions.map((p) => (p.id === rx.id ? { ...p, vehicle: e.target.value as any } : p));
                        setPrescriptions(updated);
                      }}
                      className="w-full p-2 bg-white border border-slate-300 rounded-lg font-medium"
                    >
                      {VEHICLE_OPTIONS.map((v) => (
                        <option key={v} value={v}>{v}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Dosage</label>
                    <input
                      type="text"
                      placeholder="e.g. 4 pills TDS, 10 drops BD"
                      value={rx.dosage}
                      onChange={(e) => {
                        const updated = prescriptions.map((p) => (p.id === rx.id ? { ...p, dosage: e.target.value } : p));
                        setPrescriptions(updated);
                      }}
                      className="w-full p-2 bg-white border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Frequency</label>
                    <select
                      value={rx.frequency}
                      onChange={(e) => {
                        const updated = prescriptions.map((p) => (p.id === rx.id ? { ...p, frequency: e.target.value } : p));
                        setPrescriptions(updated);
                      }}
                      className="w-full p-2 bg-white border border-slate-300 rounded-lg font-medium"
                    >
                      {FREQUENCY_OPTIONS.map((f) => (
                        <option key={f} value={f}>{f}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Duration (Days)</label>
                    <input
                      type="number"
                      min="1"
                      value={rx.durationDays}
                      onChange={(e) => {
                        const updated = prescriptions.map((p) => (p.id === rx.id ? { ...p, durationDays: Number(e.target.value) } : p));
                        setPrescriptions(updated);
                      }}
                      className="w-full p-2 bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Special Repetition / Intake Instructions</label>
                  <input
                    type="text"
                    placeholder="Take on clean tongue empty stomach. Avoid raw onion/garlic/coffee/camphor."
                    value={rx.instructions}
                    onChange={(e) => {
                      const updated = prescriptions.map((p) => (p.id === rx.id ? { ...p, instructions: e.target.value } : p));
                      setPrescriptions(updated);
                    }}
                    className="w-full p-2 bg-white border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 7: Follow-up & Herring's Law Tracker */}
      {activeTab === 'followup' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-6 animate-in fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="flex items-center space-x-2">
              <RotateCcw className="w-5 h-5 text-emerald-600" />
              <div>
                <h2 className="text-base font-bold text-slate-900">Follow-up Tracker & Herring's Law Analysis</h2>
                <p className="text-xs text-slate-500">
                  Track remedy reaction direction: From above downwards, inside outwards, center to periphery, or reverse order of symptoms
                </p>
              </div>
            </div>

            <button
              id="btn-add-followup-entry"
              onClick={handleAddFollowUp}
              className="inline-flex items-center space-x-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 rounded-xl text-xs font-bold transition self-start"
            >
              <Plus className="w-4 h-4" />
              <span>Record New Follow-up</span>
            </button>
          </div>

          <div className="space-y-4">
            {followUps.map((fu, idx) => (
              <div key={fu.id} className="p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center space-x-2">
                    <span className="font-bold text-slate-900 text-sm">Follow-up #{followUps.length - idx}</span>
                    <input
                      type="date"
                      value={fu.date}
                      onChange={(e) => {
                        const updated = followUps.map((f) => (f.id === fu.id ? { ...f, date: e.target.value } : f));
                        setFollowUps(updated);
                      }}
                      className="p-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
                    />
                  </div>

                  <div className="flex items-center space-x-2">
                    <span className="font-bold text-slate-700">Herring's Law Direction:</span>
                    <select
                      value={fu.herringsLawAssessment}
                      onChange={(e) => {
                        const updated = followUps.map((f) => (f.id === fu.id ? { ...f, herringsLawAssessment: e.target.value as any } : f));
                        setFollowUps(updated);
                      }}
                      className="p-1.5 bg-white border border-emerald-500 font-bold text-emerald-900 rounded-lg text-xs"
                    >
                      <option value="Above downwards (Favorable)">Above downwards (Favorable)</option>
                      <option value="Inside outwards (Favorable)">Inside outwards (Favorable)</option>
                      <option value="Important to less important organ (Favorable)">Important to less important organ (Favorable)</option>
                      <option value="Reverse order of appearance (Favorable)">Reverse order of appearance (Favorable)</option>
                      <option value="Homeopathic Aggravation followed by Amelioration">Homeopathic Aggravation followed by Amelioration</option>
                      <option value="Status Quo (No Change)">Status Quo (No Change)</option>
                      <option value="Suppression / Reverse of Herring's Law (Unfavorable)">Suppression / Reverse (Unfavorable)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-800 mb-1">Symptom Changes & Patient Observations</label>
                  <textarea
                    rows={3}
                    placeholder="Describe improvements, return of old symptoms, changes in energy/sleep/mind..."
                    value={fu.symptomChanges}
                    onChange={(e) => {
                      const updated = followUps.map((f) => (f.id === fu.id ? { ...f, symptomChanges: e.target.value } : f));
                      setFollowUps(updated);
                    }}
                    className="w-full p-2.5 bg-white border border-slate-300 rounded-xl"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">Prescription Modification / Plan</label>
                    <input
                      type="text"
                      placeholder="e.g. Placebo continued, or 1 dose 1M potency given"
                      value={fu.prescribedChange}
                      onChange={(e) => {
                        const updated = followUps.map((f) => (f.id === fu.id ? { ...f, prescribedChange: e.target.value } : f));
                        setFollowUps(updated);
                      }}
                      className="w-full p-2.5 bg-white border border-slate-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">Next Follow-up Appointment Date</label>
                    <input
                      type="date"
                      value={fu.nextFollowUpDate}
                      onChange={(e) => {
                        const updated = followUps.map((f) => (f.id === fu.id ? { ...f, nextFollowUpDate: e.target.value } : f));
                        setFollowUps(updated);
                      }}
                      className="w-full p-2 bg-white border border-slate-300 rounded-xl"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
