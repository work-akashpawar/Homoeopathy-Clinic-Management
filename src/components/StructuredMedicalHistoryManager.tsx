import React, { useState } from 'react';
import { 
  Plus, 
  Trash2, 
  AlertTriangle, 
  Activity, 
  Scissors, 
  ShieldAlert, 
  Edit3, 
  Check, 
  X, 
  HelpCircle,
  FileHeart,
  ChevronDown,
  ChevronUp,
  Tag
} from 'lucide-react';
import { 
  StructuredMedicalHistory, 
  ChronicConditionItem, 
  PastSurgeryItem, 
  KnownAllergyItem 
} from '../types';

interface StructuredMedicalHistoryManagerProps {
  history: StructuredMedicalHistory;
  onChange: (updated: StructuredMedicalHistory) => void;
  readOnly?: boolean;
  compact?: boolean;
  className?: string;
  title?: string;
  subtitle?: string;
  activeSubTab?: 'conditions' | 'surgeries' | 'allergies' | 'additional';
  onSubTabChange?: (tab: 'conditions' | 'surgeries' | 'allergies' | 'additional') => void;
}

// Preset Quick Suggestions for Homeopaths & Clinicians
const QUICK_CONDITIONS = [
  'Hypertension',
  'Type 2 Diabetes Mellitus',
  'Bronchial Asthma',
  'Hypothyroidism',
  'Rheumatoid Arthritis',
  'GERD / Acid Reflux',
  'Chronic Migraine',
  'Eczema / Atopic Dermatitis',
  'Allergic Rhinitis / Sinusitis',
  'Irritable Bowel Syndrome (IBS)',
  'Hyperlipidemia / Cholesterol',
  'Anxiety / Depressive Disorder'
];

const QUICK_SURGERIES = [
  'Appendectomy',
  'Cholecystectomy (Gallbladder)',
  'Caesarean Section (C-Section)',
  'Tonsillectomy / Adenoidectomy',
  'Hysterectomy',
  'Knee Arthroscopy / Joint Replacement',
  'Hernia Repair (Inguinal/Umbilical)',
  'Cataract Extraction (IOL)'
];

const QUICK_ALLERGENS = [
  { allergen: 'Penicillin / Amoxicillin', category: 'Drug', severity: 'Severe / Anaphylactic', reaction: 'Urticaria & Wheezing' },
  { allergen: 'Sulfa Drugs / Bactrim', category: 'Drug', severity: 'Moderate', reaction: 'Maculopapular rash' },
  { allergen: 'NSAIDs / Aspirin', category: 'Drug', severity: 'Moderate', reaction: 'Gastric irritation & bronchospasm' },
  { allergen: 'Peanuts / Tree Nuts', category: 'Food', severity: 'Severe / Anaphylactic', reaction: 'Throat swelling & hives' },
  { allergen: 'Shellfish / Prawns', category: 'Food', severity: 'Moderate', reaction: 'Angioedema & lip swelling' },
  { allergen: 'Cow\'s Milk / Lactose', category: 'Food', severity: 'Mild', reaction: 'Digestive cramping & bloating' },
  { allergen: 'House Dust Mites', category: 'Environmental', severity: 'Moderate', reaction: 'Sneezing, allergic rhinitis' },
  { allergen: 'Pollen / Grass', category: 'Environmental', severity: 'Mild', reaction: 'Allergic conjunctivitis' },
  { allergen: 'Nickel / Costume Jewelry', category: 'Contact', severity: 'Mild', reaction: 'Contact dermatitis / itching' },
  { allergen: 'Latex Gloves', category: 'Contact', severity: 'Moderate', reaction: 'Hand erythema & pruritus' }
];

export const StructuredMedicalHistoryManager: React.FC<StructuredMedicalHistoryManagerProps> = ({
  history,
  onChange,
  readOnly = false,
  compact = false,
  className = '',
  title = 'Structured Medical History & Risk Profile',
  subtitle = 'Track chronic conditions, past surgeries, and drug/environmental allergies',
  activeSubTab: controlledSubTab,
  onSubTabChange
}) => {
  const [internalSubTab, setInternalSubTab] = useState<'conditions' | 'surgeries' | 'allergies' | 'additional'>('conditions');
  const activeSubTab = controlledSubTab ?? internalSubTab;
  const setActiveSubTab = (tab: 'conditions' | 'surgeries' | 'allergies' | 'additional') => {
    setInternalSubTab(tab);
    onSubTabChange?.(tab);
  };
  
  // New Item Draft States
  const [newCondition, setNewCondition] = useState<Partial<ChronicConditionItem>>({
    condition: '',
    diagnosedYear: '',
    status: 'Active',
    treatmentOrMedication: '',
    notes: ''
  });

  const [newSurgery, setNewSurgery] = useState<Partial<PastSurgeryItem>>({
    procedure: '',
    year: '',
    hospitalOrSurgeon: '',
    anesthesiaComplications: 'None',
    outcome: 'Uneventful recovery',
    notes: ''
  });

  const [newAllergy, setNewAllergy] = useState<Partial<KnownAllergyItem>>({
    allergen: '',
    category: 'Drug',
    severity: 'Moderate',
    reaction: '',
    notes: ''
  });

  const [editingConditionId, setEditingConditionId] = useState<string | null>(null);
  const [editingSurgeryId, setEditingSurgeryId] = useState<string | null>(null);
  const [editingAllergyId, setEditingAllergyId] = useState<string | null>(null);

  // --- Handlers for Chronic Conditions ---
  const handleAddCondition = (presetName?: string) => {
    const conditionName = presetName || newCondition.condition?.trim();
    if (!conditionName) return;

    const item: ChronicConditionItem = {
      id: `cond-${Date.now()}`,
      condition: conditionName,
      diagnosedYear: newCondition.diagnosedYear || new Date().getFullYear().toString(),
      status: (newCondition.status as any) || 'Active',
      treatmentOrMedication: newCondition.treatmentOrMedication || '',
      notes: newCondition.notes || ''
    };

    onChange({
      ...history,
      chronicConditions: [...(history.chronicConditions || []), item]
    });

    setNewCondition({
      condition: '',
      diagnosedYear: '',
      status: 'Active',
      treatmentOrMedication: '',
      notes: ''
    });
  };

  const handleUpdateCondition = (id: string, updates: Partial<ChronicConditionItem>) => {
    onChange({
      ...history,
      chronicConditions: (history.chronicConditions || []).map((c) =>
        c.id === id ? { ...c, ...updates } : c
      )
    });
  };

  const handleDeleteCondition = (id: string) => {
    onChange({
      ...history,
      chronicConditions: (history.chronicConditions || []).filter((c) => c.id !== id)
    });
  };

  // --- Handlers for Past Surgeries ---
  const handleAddSurgery = (presetProcedure?: string) => {
    const proc = presetProcedure || newSurgery.procedure?.trim();
    if (!proc) return;

    const item: PastSurgeryItem = {
      id: `surg-${Date.now()}`,
      procedure: proc,
      year: newSurgery.year || '',
      hospitalOrSurgeon: newSurgery.hospitalOrSurgeon || '',
      anesthesiaComplications: newSurgery.anesthesiaComplications || 'None',
      outcome: newSurgery.outcome || 'Uneventful recovery',
      notes: newSurgery.notes || ''
    };

    onChange({
      ...history,
      pastSurgeries: [...(history.pastSurgeries || []), item]
    });

    setNewSurgery({
      procedure: '',
      year: '',
      hospitalOrSurgeon: '',
      anesthesiaComplications: 'None',
      outcome: 'Uneventful recovery',
      notes: ''
    });
  };

  const handleUpdateSurgery = (id: string, updates: Partial<PastSurgeryItem>) => {
    onChange({
      ...history,
      pastSurgeries: (history.pastSurgeries || []).map((s) =>
        s.id === id ? { ...s, ...updates } : s
      )
    });
  };

  const handleDeleteSurgery = (id: string) => {
    onChange({
      ...history,
      pastSurgeries: (history.pastSurgeries || []).filter((s) => s.id !== id)
    });
  };

  // --- Handlers for Known Allergies ---
  const handleAddAllergy = (preset?: typeof QUICK_ALLERGENS[0]) => {
    const allergenName = preset ? preset.allergen : newAllergy.allergen?.trim();
    if (!allergenName) return;

    const item: KnownAllergyItem = {
      id: `allergy-${Date.now()}`,
      allergen: allergenName,
      category: (preset ? preset.category : newAllergy.category) as any || 'Drug',
      severity: (preset ? preset.severity : newAllergy.severity) as any || 'Moderate',
      reaction: preset ? preset.reaction : (newAllergy.reaction?.trim() || 'Adverse allergic response'),
      notes: newAllergy.notes || ''
    };

    onChange({
      ...history,
      knownAllergies: [...(history.knownAllergies || []), item]
    });

    setNewAllergy({
      allergen: '',
      category: 'Drug',
      severity: 'Moderate',
      reaction: '',
      notes: ''
    });
  };

  const handleUpdateAllergy = (id: string, updates: Partial<KnownAllergyItem>) => {
    onChange({
      ...history,
      knownAllergies: (history.knownAllergies || []).map((a) =>
        a.id === id ? { ...a, ...updates } : a
      )
    });
  };

  const handleDeleteAllergy = (id: string) => {
    onChange({
      ...history,
      knownAllergies: (history.knownAllergies || []).filter((a) => a.id !== id)
    });
  };

  const conditionsCount = history.chronicConditions?.length || 0;
  const surgeriesCount = history.pastSurgeries?.length || 0;
  const allergiesCount = history.knownAllergies?.length || 0;

  return (
    <div className={`bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden ${className}`}>
      {/* Header */}
      <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-900 to-slate-800 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
            <FileHeart className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-bold flex items-center gap-2">
              <span>{title}</span>
              {allergiesCount > 0 && (
                <span className="text-[10px] bg-rose-500/90 text-white font-black px-2 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  <span>{allergiesCount} {allergiesCount === 1 ? 'Allergy' : 'Allergies'}</span>
                </span>
              )}
            </h3>
            <p className="text-xs text-slate-300 mt-0.5">
              {subtitle}
            </p>
          </div>
        </div>

        {/* Counts summary pills */}
        <div className="flex items-center gap-2 self-start sm:self-auto text-[11px]">
          <span className="bg-slate-800/80 border border-slate-700 px-2.5 py-1 rounded-lg text-slate-200">
            <strong className="text-emerald-400 font-bold">{conditionsCount}</strong> Conditions
          </span>
          <span className="bg-slate-800/80 border border-slate-700 px-2.5 py-1 rounded-lg text-slate-200">
            <strong className="text-sky-400 font-bold">{surgeriesCount}</strong> Surgeries
          </span>
          <span className="bg-slate-800/80 border border-slate-700 px-2.5 py-1 rounded-lg text-slate-200">
            <strong className="text-rose-400 font-bold">{allergiesCount}</strong> Allergies
          </span>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center border-b border-slate-200 bg-slate-50/70 p-2 gap-1.5 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveSubTab('conditions')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition shrink-0 cursor-pointer ${
            activeSubTab === 'conditions'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-200/60'
          }`}
        >
          <Activity className="w-3.5 h-3.5" />
          <span>Chronic Conditions ({conditionsCount})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('surgeries')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition shrink-0 cursor-pointer ${
            activeSubTab === 'surgeries'
              ? 'bg-sky-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-200/60'
          }`}
        >
          <Scissors className="w-3.5 h-3.5" />
          <span>Past Surgeries & Procedures ({surgeriesCount})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('allergies')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition shrink-0 cursor-pointer ${
            activeSubTab === 'allergies'
              ? 'bg-rose-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-200/60'
          }`}
        >
          <ShieldAlert className="w-3.5 h-3.5" />
          <span>Known Allergies & Alerts ({allergiesCount})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('additional')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition shrink-0 cursor-pointer ${
            activeSubTab === 'additional'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-200/60'
          }`}
        >
          <FileHeart className="w-3.5 h-3.5" />
          <span>Childhood & Genetic Notes</span>
        </button>
      </div>

      {/* Main Content Area */}
      <div className="p-4 sm:p-6 space-y-6">
        
        {/* TAB 1: CHRONIC CONDITIONS */}
        {activeSubTab === 'conditions' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Documented Chronic Diseases & Morbidities
                </h4>
                <p className="text-xs text-slate-400">
                  Vital for identifying miasmatic background (Psora/Sycosis/Syphilis) and disease chronicity
                </p>
              </div>

              {!readOnly && (
                <div className="flex flex-wrap gap-1 text-[11px]">
                  <span className="text-slate-400 self-center mr-1">Quick Add:</span>
                  {QUICK_CONDITIONS.slice(0, 5).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => handleAddCondition(q)}
                      className="px-2 py-0.5 bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 text-slate-700 rounded-md border border-slate-200 transition text-[10px] font-semibold cursor-pointer"
                    >
                      + {q}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* List of Chronic Conditions */}
            {conditionsCount === 0 ? (
              <div className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-slate-400 text-xs">
                <Activity className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                <p className="font-semibold text-slate-700">No chronic medical conditions recorded yet.</p>
                {!readOnly && <p className="mt-1">Add conditions using the form below or quick suggestions above.</p>}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {history.chronicConditions.map((cond) => {
                  const statusColor = 
                    cond.status === 'Active' ? 'bg-amber-100 text-amber-800 border-amber-200' :
                    cond.status === 'Managed' ? 'bg-emerald-100 text-emerald-800 border-emerald-200' :
                    'bg-slate-100 text-slate-700 border-slate-200';

                  const isEditing = editingConditionId === cond.id;

                  return (
                    <div
                      key={cond.id}
                      className="p-3.5 rounded-2xl border border-slate-200 bg-white hover:border-emerald-300 transition shadow-2xs space-y-2 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 text-sm">{cond.condition}</span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusColor}`}>
                              {cond.status}
                            </span>
                          </div>
                          {cond.diagnosedYear && (
                            <span className="text-[11px] text-slate-400 font-mono">
                              Diagnosed: {cond.diagnosedYear}
                            </span>
                          )}
                        </div>

                        {!readOnly && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setEditingConditionId(isEditing ? null : cond.id)}
                              className="p-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition"
                              title="Edit item"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCondition(cond.id)}
                              className="p-1 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition"
                              title="Delete condition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      {cond.treatmentOrMedication && (
                        <div className="bg-slate-50 p-2 rounded-xl text-slate-700 text-[11px]">
                          <strong className="text-slate-900">Current Rx/Care:</strong> {cond.treatmentOrMedication}
                        </div>
                      )}

                      {cond.notes && (
                        <p className="text-slate-500 italic text-[11px]">
                          "{cond.notes}"
                        </p>
                      )}

                      {/* Inline Editing Form */}
                      {isEditing && !readOnly && (
                        <div className="pt-2 border-t border-slate-100 space-y-2">
                          <div className="grid grid-cols-2 gap-2">
                            <select
                              value={cond.status}
                              onChange={(e) => handleUpdateCondition(cond.id, { status: e.target.value as any })}
                              className="p-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs"
                            >
                              <option value="Active">Active</option>
                              <option value="Managed">Managed</option>
                              <option value="Resolved">Resolved</option>
                            </select>
                            <input
                              type="text"
                              value={cond.diagnosedYear || ''}
                              onChange={(e) => handleUpdateCondition(cond.id, { diagnosedYear: e.target.value })}
                              placeholder="Year Diagnosed"
                              className="p-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs"
                            />
                          </div>
                          <input
                            type="text"
                            value={cond.treatmentOrMedication || ''}
                            onChange={(e) => handleUpdateCondition(cond.id, { treatmentOrMedication: e.target.value })}
                            placeholder="Current Medications / Treatment"
                            className="w-full p-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => setEditingConditionId(null)}
                            className="text-[10px] font-bold text-emerald-700 hover:underline"
                          >
                            Done Editing
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Add Condition Form */}
            {!readOnly && (
              <div className="p-4 bg-slate-50/80 rounded-2xl border border-slate-200 space-y-3">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Add New Chronic Condition</span>
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs">
                  <div className="sm:col-span-5">
                    <input
                      type="text"
                      placeholder="Condition name (e.g. Hypertension, Asthma)..."
                      value={newCondition.condition || ''}
                      onChange={(e) => setNewCondition({ ...newCondition, condition: e.target.value })}
                      className="w-full p-2 bg-white border border-slate-300 rounded-xl"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <input
                      type="text"
                      placeholder="Year (e.g. 2018)"
                      value={newCondition.diagnosedYear || ''}
                      onChange={(e) => setNewCondition({ ...newCondition, diagnosedYear: e.target.value })}
                      className="w-full p-2 bg-white border border-slate-300 rounded-xl"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <select
                      value={newCondition.status || 'Active'}
                      onChange={(e) => setNewCondition({ ...newCondition, status: e.target.value as any })}
                      className="w-full p-2 bg-white border border-slate-300 rounded-xl font-medium"
                    >
                      <option value="Active">Active</option>
                      <option value="Managed">Managed</option>
                      <option value="Resolved">Resolved</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <button
                      type="button"
                      onClick={() => handleAddCondition()}
                      className="w-full p-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-xs transition cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <input
                    type="text"
                    placeholder="Allopathic medications / supplements (e.g. Amlodipine 5mg, Inhaler SOS)..."
                    value={newCondition.treatmentOrMedication || ''}
                    onChange={(e) => setNewCondition({ ...newCondition, treatmentOrMedication: e.target.value })}
                    className="p-2 bg-white border border-slate-300 rounded-xl"
                  />
                  <input
                    type="text"
                    placeholder="Notes on progression, triggers, or suppression..."
                    value={newCondition.notes || ''}
                    onChange={(e) => setNewCondition({ ...newCondition, notes: e.target.value })}
                    className="p-2 bg-white border border-slate-300 rounded-xl"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: PAST SURGERIES & PROCEDURES */}
        {activeSubTab === 'surgeries' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Surgical Interventions & Hospitalizations
                </h4>
                <p className="text-xs text-slate-400">
                  Critical for evaluating scar tissues, suppressed discharges, and anesthetics sequelae
                </p>
              </div>

              {!readOnly && (
                <div className="flex flex-wrap gap-1 text-[11px]">
                  <span className="text-slate-400 self-center mr-1">Quick Add:</span>
                  {QUICK_SURGERIES.slice(0, 4).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => handleAddSurgery(s)}
                      className="px-2 py-0.5 bg-slate-100 hover:bg-sky-50 hover:text-sky-700 text-slate-700 rounded-md border border-slate-200 transition text-[10px] font-semibold cursor-pointer"
                    >
                      + {s}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Surgeries List */}
            {surgeriesCount === 0 ? (
              <div className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-slate-400 text-xs">
                <Scissors className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                <p className="font-semibold text-slate-700">No surgical history recorded.</p>
                {!readOnly && <p className="mt-1">Add major or minor operations, scopes, or biopsies.</p>}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {history.pastSurgeries.map((surg) => {
                  const isEditing = editingSurgeryId === surg.id;

                  return (
                    <div
                      key={surg.id}
                      className="p-3.5 rounded-2xl border border-slate-200 bg-white hover:border-sky-300 transition shadow-2xs space-y-2 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 text-sm">{surg.procedure}</span>
                            {surg.year && (
                              <span className="px-2 py-0.5 bg-sky-50 text-sky-800 border border-sky-200 rounded-md text-[10px] font-mono font-bold">
                                {surg.year}
                              </span>
                            )}
                          </div>
                          {surg.hospitalOrSurgeon && (
                            <span className="text-[11px] text-slate-400 block mt-0.5">
                              {surg.hospitalOrSurgeon}
                            </span>
                          )}
                        </div>

                        {!readOnly && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setEditingSurgeryId(isEditing ? null : surg.id)}
                              className="p-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition"
                              title="Edit item"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSurgery(surg.id)}
                              className="p-1 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition"
                              title="Delete surgery"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-[11px] bg-slate-50 p-2 rounded-xl">
                        <div>
                          <strong className="text-slate-700 block">Anesthesia:</strong>
                          <span className="text-slate-600">{surg.anesthesiaComplications || 'No issues'}</span>
                        </div>
                        <div>
                          <strong className="text-slate-700 block">Outcome/Healing:</strong>
                          <span className="text-slate-600">{surg.outcome || 'Normal recovery'}</span>
                        </div>
                      </div>

                      {surg.notes && (
                        <p className="text-slate-500 italic text-[11px]">
                          "{surg.notes}"
                        </p>
                      )}

                      {isEditing && !readOnly && (
                        <div className="pt-2 border-t border-slate-100 space-y-2">
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={surg.year || ''}
                              onChange={(e) => handleUpdateSurgery(surg.id, { year: e.target.value })}
                              placeholder="Year / Date"
                              className="p-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs"
                            />
                            <input
                              type="text"
                              value={surg.anesthesiaComplications || ''}
                              onChange={(e) => handleUpdateSurgery(surg.id, { anesthesiaComplications: e.target.value })}
                              placeholder="Anesthesia reaction"
                              className="p-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => setEditingSurgeryId(null)}
                            className="text-[10px] font-bold text-sky-700 hover:underline"
                          >
                            Done Editing
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Add Surgery Form */}
            {!readOnly && (
              <div className="p-4 bg-slate-50/80 rounded-2xl border border-slate-200 space-y-3">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5 text-sky-600" />
                  <span>Log Surgical Procedure</span>
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs">
                  <div className="sm:col-span-5">
                    <input
                      type="text"
                      placeholder="Procedure name (e.g. Appendectomy, Tonsillectomy)..."
                      value={newSurgery.procedure || ''}
                      onChange={(e) => setNewSurgery({ ...newSurgery, procedure: e.target.value })}
                      className="w-full p-2 bg-white border border-slate-300 rounded-xl"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <input
                      type="text"
                      placeholder="Year (e.g. 2014)"
                      value={newSurgery.year || ''}
                      onChange={(e) => setNewSurgery({ ...newSurgery, year: e.target.value })}
                      className="w-full p-2 bg-white border border-slate-300 rounded-xl"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <input
                      type="text"
                      placeholder="Hospital or Doctor"
                      value={newSurgery.hospitalOrSurgeon || ''}
                      onChange={(e) => setNewSurgery({ ...newSurgery, hospitalOrSurgeon: e.target.value })}
                      className="w-full p-2 bg-white border border-slate-300 rounded-xl"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <button
                      type="button"
                      onClick={() => handleAddSurgery()}
                      className="w-full p-2 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-xl shadow-xs transition cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <input
                    type="text"
                    placeholder="Anesthesia complications / reactions (e.g. severe post-op nausea, headache)..."
                    value={newSurgery.anesthesiaComplications || ''}
                    onChange={(e) => setNewSurgery({ ...newSurgery, anesthesiaComplications: e.target.value })}
                    className="p-2 bg-white border border-slate-300 rounded-xl"
                  />
                  <input
                    type="text"
                    placeholder="Outcome & scar healing (e.g. Keloid scar formation, long recovery)..."
                    value={newSurgery.outcome || ''}
                    onChange={(e) => setNewSurgery({ ...newSurgery, outcome: e.target.value })}
                    className="p-2 bg-white border border-slate-300 rounded-xl"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: KNOWN ALLERGIES & ALERTS */}
        {activeSubTab === 'allergies' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-rose-700 flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-rose-600" />
                  <span>Hypersensitivity, Drug & Food Allergies</span>
                </h4>
                <p className="text-xs text-slate-400">
                  Critical alerts for patient safety and classical psoric hypersensitivity assessment
                </p>
              </div>

              {!readOnly && (
                <div className="flex flex-wrap gap-1 text-[11px]">
                  <span className="text-slate-400 self-center mr-1">Common:</span>
                  {QUICK_ALLERGENS.slice(0, 4).map((a) => (
                    <button
                      key={a.allergen}
                      type="button"
                      onClick={() => handleAddAllergy(a)}
                      className="px-2 py-0.5 bg-rose-50 hover:bg-rose-100 hover:text-rose-800 text-rose-700 rounded-md border border-rose-200 transition text-[10px] font-semibold cursor-pointer"
                    >
                      + {a.allergen}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Allergies List */}
            {allergiesCount === 0 ? (
              <div className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-slate-400 text-xs">
                <ShieldAlert className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                <p className="font-semibold text-slate-700">No known allergies logged (NKDA).</p>
                {!readOnly && <p className="mt-1">Add drug, food, pollen, or contact allergies to maintain clinical precautions.</p>}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {history.knownAllergies.map((alg) => {
                  const severityBadge = 
                    alg.severity === 'Severe / Anaphylactic' ? 'bg-rose-600 text-white animate-pulse' :
                    alg.severity === 'Moderate' ? 'bg-amber-100 text-amber-800 border-amber-300' :
                    'bg-slate-100 text-slate-700 border-slate-200';

                  const isEditing = editingAllergyId === alg.id;

                  return (
                    <div
                      key={alg.id}
                      className="p-3.5 rounded-2xl border border-rose-200 bg-rose-50/20 hover:border-rose-300 transition shadow-2xs space-y-2 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-rose-950 text-sm">{alg.allergen}</span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${severityBadge}`}>
                              {alg.severity}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-500 font-medium">
                            Category: <strong className="text-slate-700">{alg.category}</strong>
                          </span>
                        </div>

                        {!readOnly && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setEditingAllergyId(isEditing ? null : alg.id)}
                              className="p-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition"
                              title="Edit item"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteAllergy(alg.id)}
                              className="p-1 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition"
                              title="Delete allergy"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="bg-white p-2 rounded-xl border border-rose-100 text-rose-900 text-[11px]">
                        <strong className="text-rose-950">Manifested Reaction:</strong> {alg.reaction}
                      </div>

                      {alg.notes && (
                        <p className="text-slate-500 italic text-[11px]">
                          "{alg.notes}"
                        </p>
                      )}

                      {isEditing && !readOnly && (
                        <div className="pt-2 border-t border-rose-200 space-y-2">
                          <div className="grid grid-cols-2 gap-2">
                            <select
                              value={alg.severity}
                              onChange={(e) => handleUpdateAllergy(alg.id, { severity: e.target.value as any })}
                              className="p-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                            >
                              <option value="Mild">Mild</option>
                              <option value="Moderate">Moderate</option>
                              <option value="Severe / Anaphylactic">Severe / Anaphylactic</option>
                            </select>
                            <select
                              value={alg.category}
                              onChange={(e) => handleUpdateAllergy(alg.id, { category: e.target.value as any })}
                              className="p-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                            >
                              <option value="Drug">Drug</option>
                              <option value="Food">Food</option>
                              <option value="Environmental">Environmental</option>
                              <option value="Contact">Contact</option>
                              <option value="Other">Other</option>
                            </select>
                          </div>
                          <input
                            type="text"
                            value={alg.reaction || ''}
                            onChange={(e) => handleUpdateAllergy(alg.id, { reaction: e.target.value })}
                            placeholder="Reaction"
                            className="w-full p-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => setEditingAllergyId(null)}
                            className="text-[10px] font-bold text-rose-700 hover:underline"
                          >
                            Done Editing
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Add Allergy Form */}
            {!readOnly && (
              <div className="p-4 bg-rose-50/50 rounded-2xl border border-rose-200 space-y-3">
                <span className="text-xs font-bold text-rose-900 flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5 text-rose-600" />
                  <span>Record Known Allergy / Sensitivities</span>
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs">
                  <div className="sm:col-span-5">
                    <input
                      type="text"
                      placeholder="Allergen name (e.g. Penicillin, Peanuts, Pollen)..."
                      value={newAllergy.allergen || ''}
                      onChange={(e) => setNewAllergy({ ...newAllergy, allergen: e.target.value })}
                      className="w-full p-2 bg-white border border-rose-300 rounded-xl"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <select
                      value={newAllergy.category || 'Drug'}
                      onChange={(e) => setNewAllergy({ ...newAllergy, category: e.target.value as any })}
                      className="w-full p-2 bg-white border border-rose-300 rounded-xl font-medium"
                    >
                      <option value="Drug">Drug</option>
                      <option value="Food">Food</option>
                      <option value="Environmental">Environmental</option>
                      <option value="Contact">Contact</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div className="sm:col-span-3">
                    <select
                      value={newAllergy.severity || 'Moderate'}
                      onChange={(e) => setNewAllergy({ ...newAllergy, severity: e.target.value as any })}
                      className="w-full p-2 bg-white border border-rose-300 rounded-xl font-medium text-rose-900"
                    >
                      <option value="Mild">Mild</option>
                      <option value="Moderate">Moderate</option>
                      <option value="Severe / Anaphylactic">Severe / Anaphylactic</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <button
                      type="button"
                      onClick={() => handleAddAllergy()}
                      className="w-full p-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl shadow-xs transition cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <input
                    type="text"
                    placeholder="Reaction symptoms (e.g. Urticaria, Bronchospasm, Angioedema, Rash)..."
                    value={newAllergy.reaction || ''}
                    onChange={(e) => setNewAllergy({ ...newAllergy, reaction: e.target.value })}
                    className="p-2 bg-white border border-rose-300 rounded-xl"
                  />
                  <input
                    type="text"
                    placeholder="Notes (e.g. occurred in 2021, confirmed by IgE skin test)..."
                    value={newAllergy.notes || ''}
                    onChange={(e) => setNewAllergy({ ...newAllergy, notes: e.target.value })}
                    className="p-2 bg-white border border-rose-300 rounded-xl"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: CHILDHOOD, GENETIC & VACCINATION NOTES */}
        {activeSubTab === 'additional' && (
          <div className="space-y-4">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Childhood Infections, Vaccinosis & Heredity
              </h4>
              <p className="text-xs text-slate-400">
                Classical homeopathic history: past suppressions, vaccinosis (Thuja/Silicea states), and miasmatic inheritance
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Childhood Illnesses & Eruptive Fevers
                </label>
                <textarea
                  rows={3}
                  disabled={readOnly}
                  value={history.childhoodIllnesses || ''}
                  onChange={(e) => onChange({ ...history, childhoodIllnesses: e.target.value })}
                  placeholder="e.g. Chickenpox at age 6, Measles at 8, Recurrent mumps, suppressed eczema..."
                  className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white disabled:opacity-80"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Vaccination History & Vaccinosis Reactions
                </label>
                <textarea
                  rows={3}
                  disabled={readOnly}
                  value={history.vaccinationHistory || ''}
                  onChange={(e) => onChange({ ...history, vaccinationHistory: e.target.value })}
                  placeholder="e.g. Regular immunizations, prolonged cough after DPT, eczema flared after vaccine..."
                  className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white disabled:opacity-80"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Family & Genetic Tendencies (Miasmatic Inheritance)
                </label>
                <textarea
                  rows={3}
                  disabled={readOnly}
                  value={history.familyGeneticHistory || ''}
                  onChange={(e) => onChange({ ...history, familyGeneticHistory: e.target.value })}
                  placeholder="e.g. Maternal diabetes, paternal hypertension & stroke, maternal aunt with breast cancer..."
                  className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white disabled:opacity-80"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Personal Habits & Lifestyle Factors
                </label>
                <textarea
                  rows={3}
                  disabled={readOnly}
                  value={history.habitsAddictions || ''}
                  onChange={(e) => onChange({ ...history, habitsAddictions: e.target.value })}
                  placeholder="e.g. Tobacco / Alcohol / High caffeine intake, sedentary lifestyle, night work shifts..."
                  className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white disabled:opacity-80"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">
                  Past Medical History Summary, Hospitalizations & General Clinical Remarks
                </label>
                <textarea
                  rows={3}
                  disabled={readOnly}
                  value={history.generalRemarks || ''}
                  onChange={(e) => onChange({ ...history, generalRemarks: e.target.value })}
                  placeholder="e.g. Hospitalized for typhoid in 2018, prolonged steroid ointment use for skin eruptions in 2020, recurrent UTI history, major injuries or fractures..."
                  className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white disabled:opacity-80"
                />
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
