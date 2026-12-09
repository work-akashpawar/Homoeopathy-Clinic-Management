import { AppDatabaseSchema, ClinicSettings, Patient, CaseRecord, InventoryItem, Invoice, Expense, Appointment } from '../types';

export const INITIAL_CLINIC_SETTINGS: ClinicSettings = {
  clinicName: 'Dr. Hahnemann Classical Homeopathy & Research Clinic',
  tagline: 'Similia Similibus Curentur - Holistic Healing with Classical Similimum',
  doctorName: 'Dr. Samuel Vance, M.D. (Homeo)',
  qualification: 'B.H.M.S., M.D. (Hom), Fellowship in Classical Predictive Homeopathy',
  regNumber: 'HOM-REG-48920-US',
  phone: '+1 (555) 382-7491',
  email: 'dr.vance@hahnemannclinic.org',
  address: 'Suite 402, Healer\'s Plaza, 742 Evergreen Terrace, Medical District',
  currencySymbol: '$',
  newPatientFee: 120,
  followUpPatientFee: 65,
  defaultConsultationFee: 120,
  defaultFollowupFee: 65,
  customLogoUrl: '',
  patientRegPrefix: 'HC-2026-',
  patientRegStartNumber: 1001,
  driveConfig: {
    clientId: '',
    apiKey: '',
    isConnected: false,
    userEmail: '',
    userName: '',
    userPhoto: '',
    lastBackupTime: null,
    lastBackupFileId: null,
    isDemoDrive: false,
    autoSyncIntervalMinutes: 60,
    autoSyncSchedule: '1_hour',
    retentionDays: 30,
    retentionVersions: 30,
    retentionPolicyType: 'both'
  }
};

export const INITIAL_PATIENTS: Patient[] = [
  {
    id: 'pat-101',
    regNo: 'HC-2026-001',
    name: 'Eleanor Sterling',
    age: 38,
    gender: 'Female',
    contact: '+1 (555) 234-8901',
    email: 'eleanor.sterling@example.com',
    bloodGroup: 'A+',
    occupation: 'Architect / Interior Designer',
    address: '14 Elmwood Drive, Riverdale',
    registrationDate: '2026-07-12',
    maritalStatus: 'Married',
    chiefComplaints: 'Chronic migraine with visual aura for 4 years; worsens with sun exposure and emotional stress. Severe hair fall and acidity.',
    medicalHistory: 'Chronic Migraine (Active); GERD (Managed) | Appendectomy (2012)',
    familyHistory: 'Father had hypertension and stroke. Mother has osteoarthritis.',
    allergies: 'Penicillin [Severe / Anaphylactic - Urticaria & Wheezing]; Synthetic perfumes [Mild - Sneezing & headache]',
    structuredMedicalHistory: {
      chronicConditions: [
        {
          id: 'cond-101-1',
          condition: 'Chronic Migraine with Aura',
          diagnosedYear: '2022',
          status: 'Active',
          treatmentOrMedication: 'Triptans SOS, Magnesium oxide 400mg',
          notes: 'Triggered by sun heat, skipping meals, mental grief. Accompanied by zigzag sparks.'
        },
        {
          id: 'cond-101-2',
          condition: 'Gastroesophageal Reflux Disease (GERD)',
          diagnosedYear: '2020',
          status: 'Managed',
          treatmentOrMedication: 'Pantoprazole 40mg before breakfast',
          notes: 'Epigastric burning after stress and spicy foods.'
        }
      ],
      pastSurgeries: [
        {
          id: 'surg-101-1',
          procedure: 'Laparoscopic Appendectomy',
          year: '2012',
          hospitalOrSurgeon: 'St. Jude Memorial Hospital',
          anesthesiaComplications: 'Mild post-operative nausea for 24 hours',
          outcome: 'Clean laparoscopic scars, no hernia',
          notes: 'Acute catarrhal appendicitis.'
        }
      ],
      knownAllergies: [
        {
          id: 'alg-101-1',
          allergen: 'Penicillin / Amoxicillin',
          category: 'Drug',
          severity: 'Severe / Anaphylactic',
          reaction: 'Severe urticaria, lip swelling, and bronchospasm',
          notes: 'Occurred at age 21 after dental abscess prescription.'
        },
        {
          id: 'alg-101-2',
          allergen: 'Synthetic Perfumes & Aerosols',
          category: 'Environmental',
          severity: 'Mild',
          reaction: 'Violent sneezing fits, rhinorrhea, frontal headache',
          notes: 'High olfactory hypersensitivity (characteristic psoric modality).'
        }
      ],
      childhoodIllnesses: 'Typhoid fever at age 16; chickenpox at age 7 with normal recovery.',
      vaccinationHistory: 'Complete childhood schedule; mild arm soreness and low grade fever after boosters.',
      familyGeneticHistory: 'Father: Essential hypertension & cerebrovascular stroke at 64; Mother: Primary osteoarthritis knees.',
      habitsAddictions: '2 cups of black tea daily; strictly avoids alcohol; sedentary work at drafting table.',
      generalRemarks: 'High psoric temperament with prominent perfectionism and sensitive nervous system.'
    },
    emergencyContact: 'Mark Sterling (Husband) - +1 (555) 234-8909',
    notes: 'Very reserved, sensitive, intellectual temperament.'
  },
  {
    id: 'pat-102',
    regNo: 'HC-2026-002',
    name: 'Jonathan Miller',
    age: 45,
    gender: 'Male',
    contact: '+1 (555) 345-6712',
    email: 'j.miller@finserve.net',
    bloodGroup: 'O+',
    occupation: 'Chief Financial Officer (CFO)',
    address: '77 Wall Street Plaza, Apt 18B',
    registrationDate: '2026-08-01',
    maritalStatus: 'Married',
    chiefComplaints: 'Gastroesophageal Reflux Disease (GERD) with severe sour belching, epigastric burning, and insomnia with waking at 3:00 AM thinking of work.',
    medicalHistory: 'Hyperlipidemia (Active); Grade 1 Fatty Liver (Active)',
    familyHistory: 'Father died of myocardial infarction at 52.',
    allergies: 'None reported.',
    structuredMedicalHistory: {
      chronicConditions: [
        {
          id: 'cond-102-1',
          condition: 'Hyperlipidemia & High Triglycerides',
          diagnosedYear: '2023',
          status: 'Active',
          treatmentOrMedication: 'Atorvastatin 10mg OD',
          notes: 'Serum triglycerides > 240 mg/dL'
        },
        {
          id: 'cond-102-2',
          condition: 'Non-Alcoholic Fatty Liver (Grade 1)',
          diagnosedYear: '2024',
          status: 'Active',
          treatmentOrMedication: 'Lifestyle modification & Milk thistle',
          notes: 'Ultrasound confirmed mild diffuse steatosis.'
        }
      ],
      pastSurgeries: [],
      knownAllergies: [],
      childhoodIllnesses: 'Mumps at age 9; recurrent childhood earaches.',
      vaccinationHistory: 'Standard adult immunizations without notable reaction.',
      familyGeneticHistory: 'Strong coronary artery disease; Father died of acute MI at 52; Paternal uncle underwent CABG at 58.',
      habitsAddictions: 'Heavy coffee consumption (4-5 espresso shots daily); social Scotch whisky on weekends; erratic late dinners.',
      generalRemarks: 'Typical Nux Vomica constitution: ambitious, driven, irritable, sleepless at 3 AM.'
    },
    emergencyContact: 'Sarah Miller (Wife) - +1 (555) 345-6799',
    notes: 'Extremely ambitious, impatient, fast worker, snappy when interrupted.'
  },
  {
    id: 'pat-103',
    regNo: 'HC-2026-003',
    name: 'Clara Oswald-Bennett',
    age: 29,
    gender: 'Female',
    contact: '+1 (555) 456-7823',
    email: 'clara.oswald@brightfuture.edu',
    bloodGroup: 'B+',
    occupation: 'Primary School Teacher',
    address: '89 Maple Leaf Crescent',
    registrationDate: '2026-08-10',
    maritalStatus: 'Single',
    chiefComplaints: 'Irregular menses (oligomenorrhea), allergic rhinitis with thick bland yellowish nasal discharge, worse in warm closed classrooms.',
    medicalHistory: 'Allergic Rhinitis (Active); Polycystic Ovarian Morphology (Managed) | Tonsillectomy (2008)',
    familyHistory: 'Mother has thyroid disorder (Hypothyroid).',
    allergies: 'Dust Mites [Moderate - Allergic rhinitis & sneezing]; Cat dander [Moderate - Eye redness & itching]',
    structuredMedicalHistory: {
      chronicConditions: [
        {
          id: 'cond-103-1',
          condition: 'Perennial Allergic Rhinitis',
          diagnosedYear: '2019',
          status: 'Active',
          treatmentOrMedication: 'Cetirizine 10mg SOS, Saline nasal spray',
          notes: 'Aggravated in warm stuffy rooms; relieved walking in open crisp air.'
        },
        {
          id: 'cond-103-2',
          condition: 'Oligomenorrhea / Mild PCOS',
          diagnosedYear: '2021',
          status: 'Managed',
          treatmentOrMedication: 'Inositol supplementation',
          notes: 'Cycle delays 45-60 days; dark scanty flow.'
        }
      ],
      pastSurgeries: [
        {
          id: 'surg-103-1',
          procedure: 'Bilateral Tonsillectomy',
          year: '2008',
          hospitalOrSurgeon: 'Children\'s Care Surgical Center',
          anesthesiaComplications: 'None',
          outcome: 'Complete recovery; recurrent throat infections ceased',
          notes: 'Done due to chronic hypertrophy and sleep apnea.'
        }
      ],
      knownAllergies: [
        {
          id: 'alg-103-1',
          allergen: 'House Dust Mites',
          category: 'Environmental',
          severity: 'Moderate',
          reaction: 'Bouts of morning sneezing and clear-to-bland nasal catarrh',
          notes: 'Confirmed by allergy skin prick test in 2020.'
        },
        {
          id: 'alg-103-2',
          allergen: 'Cat Dander & Fur',
          category: 'Environmental',
          severity: 'Moderate',
          reaction: 'Conjunctival injection, eyelid itching, and dry cough',
          notes: 'Avoids feline contact.'
        }
      ],
      childhoodIllnesses: 'Frequent sore throats and tonsillar hypertrophy up to age 11.',
      vaccinationHistory: 'Vaccinated as per schedule with no history of vaccinosis.',
      familyGeneticHistory: 'Mother has primary Hashimoto\'s hypothyroidism on Levothyroxine; Maternal grandmother had adult-onset diabetes.',
      habitsAddictions: 'Thirstless; avoids fats and heavy pastries; craves open air.',
      generalRemarks: 'Pulsatilla nigricans constitutional profile.'
    },
    emergencyContact: 'David Oswald (Father) - +1 (555) 456-7800',
    notes: 'Gentle, weeps easily during consultation, loves affection and reassurance.'
  },
  {
    id: 'pat-104',
    regNo: 'HC-2026-004',
    name: 'Liam Harrington',
    age: 9,
    gender: 'Male',
    contact: '+1 (555) 567-8934',
    email: 'emma.harrington@parentmail.com',
    bloodGroup: 'AB+',
    occupation: 'Student (4th Grade)',
    address: '230 Brookside Ave, Suburbs',
    registrationDate: '2026-08-18',
    maritalStatus: 'Child',
    chiefComplaints: 'Recurrent asthmatic bronchitis every change of weather. Night-time barking cough with suffocative attacks around 1 AM to 2 AM.',
    medicalHistory: 'Childhood Asthma (Active); Suppressed Infantile Eczema (Resolved)',
    familyHistory: 'Maternal grandfather had chronic asthma and eczema.',
    allergies: 'Cold Cow\'s Milk [Moderate - Wheezing & mucus buildup]; Egg White [Mild - Perioral red rash]',
    structuredMedicalHistory: {
      chronicConditions: [
        {
          id: 'cond-104-1',
          condition: 'Extrinsic Pediatric Asthma',
          diagnosedYear: '2023',
          status: 'Active',
          treatmentOrMedication: 'Budesonide nebulizer & Salbutamol inhaler with spacer',
          notes: 'Attacks triggered by cold drinks, weather changes, and exertion.'
        }
      ],
      pastSurgeries: [],
      knownAllergies: [
        {
          id: 'alg-104-1',
          allergen: 'Chilled Milk & Dairy Products',
          category: 'Food',
          severity: 'Moderate',
          reaction: 'Bronchial spasm and heavy chest rattling',
          notes: 'Can tolerate warm lactose-free milk in moderation.'
        },
        {
          id: 'alg-104-2',
          allergen: 'Egg White (Albumin)',
          category: 'Food',
          severity: 'Mild',
          reaction: 'Perioral erythema and itchy cheeks',
          notes: 'Noticed since weaning.'
        }
      ],
      childhoodIllnesses: 'Severe flexural eczema from 6 months to 2 years, vigorously treated with high-potency hydrocortisone ointments until it disappeared, followed by onset of asthma at age 3 (classic Hahnemannian suppression).',
      vaccinationHistory: 'Received all scheduled vaccinations; developed high fever and persistent wheeze 4 days after MMR booster.',
      familyGeneticHistory: 'Maternal grandfather had life-long bronchial asthma; Mother has hay fever.',
      habitsAddictions: 'Drinks warm water in small frequent sips; fastidious about his desk and toy arrangement.',
      generalRemarks: 'Arsenicum Album / Tubercular diathesis.'
    },
    emergencyContact: 'Emma Harrington (Mother) - +1 (555) 567-8934',
    notes: 'Very tidy boy, aligns his toys neatly, anxious about getting sick.'
  },
  {
    id: 'pat-105',
    regNo: 'HC-2026-005',
    name: 'Arthur Pendelton',
    age: 62,
    gender: 'Male',
    contact: '+1 (555) 678-9045',
    email: 'arthur.p@retiree.org',
    bloodGroup: 'O-',
    occupation: 'Retired Civil Engineer',
    address: '504 Highland Road',
    registrationDate: '2026-08-20',
    maritalStatus: 'Widowed',
    chiefComplaints: 'Bilateral knee osteoarthritis with severe joint stiffness on first waking or rising from chair; improves noticeably after walking around.',
    medicalHistory: 'Knee Osteoarthritis (Active); Benign Prostatic Hyperplasia (Managed) | Right Inguinal Hernioplasty (2016)',
    familyHistory: 'No major genetic history.',
    allergies: 'Aspirin / NSAIDs [Moderate - Gastric bleeding & severe dyspepsia]',
    structuredMedicalHistory: {
      chronicConditions: [
        {
          id: 'cond-105-1',
          condition: 'Bilateral Knee Osteoarthritis',
          diagnosedYear: '2021',
          status: 'Active',
          treatmentOrMedication: 'Glucosamine sulfate, topical heating gels',
          notes: 'Aggravated by cold damp rainy weather and first motion; ameliorated by continued walking.'
        },
        {
          id: 'cond-105-2',
          condition: 'Benign Prostatic Hyperplasia (BPH)',
          diagnosedYear: '2022',
          status: 'Managed',
          treatmentOrMedication: 'Tamsulosin 0.4mg at bedtime',
          notes: 'Nocturia 2-3 times per night.'
        }
      ],
      pastSurgeries: [
        {
          id: 'surg-105-1',
          procedure: 'Right Inguinal Hernioplasty (Mesh Repair)',
          year: '2016',
          hospitalOrSurgeon: 'Metro West Surgical Hospital',
          anesthesiaComplications: 'Spinal anesthesia with uneventful course',
          outcome: 'Stable repair, no recurrence',
          notes: 'Occurred after heavy lifting during construction site inspection.'
        }
      ],
      knownAllergies: [
        {
          id: 'alg-105-1',
          allergen: 'Aspirin & Non-Steroidal Anti-Inflammatories (NSAIDs)',
          category: 'Drug',
          severity: 'Moderate',
          reaction: 'Severe epigastric burning, acid regurgitation, and micro-gastric erosion',
          notes: 'Patient advised to avoid all NSAIDs.'
        }
      ],
      childhoodIllnesses: 'Measles at age 5; fracture of left forearm at age 14 from sports.',
      vaccinationHistory: 'All childhood and annual flu vaccines tolerated well.',
      familyGeneticHistory: 'No hereditary malignant or cardiovascular conditions.',
      habitsAddictions: 'Enjoys hot baths; restless leg movements during night.',
      generalRemarks: 'Rhus Toxicodendron picture with sycotic joint stiffness.'
    },
    emergencyContact: 'Carol Pendelton (Daughter) - +1 (555) 678-9088',
    notes: 'Restless legs at night, cannot stay in one position.'
  }
];

export const INITIAL_CASES: CaseRecord[] = [
  {
    id: 'case-201',
    patientId: 'pat-101',
    patientName: 'Eleanor Sterling',
    caseDate: '2026-07-12',
    caseType: 'Chronic',
    chiefComplaint: {
      duration: '4 years (recurrent 2-3 episodes/week)',
      onsetDate: 'Started after a severe emotional heartbreak / betrayal',
      description: 'Right-sided hammering throbbing headache beginning at 10 AM, peaking at 1 PM with bright sun, accompanied by zigzag lines in vision and nausea.',
      causation: 'Suppressed grief and emotional mortification, prolonged sun exposure.'
    },
    mindDisposition: {
      fearsPhobias: 'Fear of robbers / burglars entering the house; checks locks repeatedly before sleeping.',
      anxieties: 'Health of loved ones, failure in creative design projects.',
      emotionalState: 'Silent brooding; keeps emotions bottled up. Weeps only in solitary room and strongly dislikes anyone trying to console her.',
      angerTemperament: 'Remembers past grievances and insults for years without forgetting.',
      memoryConcentration: 'Good memory for past injuries, absent-minded while reading.',
      delusionsDreams: 'Dreams of thieves, robbers in the house, tidal waves.',
      socialBehavior: 'Reserved, dislikes crowded parties, prefers 1-2 close friends.'
    },
    physicalGenerals: {
      appetite: 'Normal, but loses appetite when emotionally upset.',
      cravings: ['Salt (adds extra salt to table food)', 'Bitter foods', 'Chilled water'],
      aversions: ['Fatty meat', 'Bread', 'Coffee'],
      thirst: 'Thirst for chilled/ice-cold water',
      thermalState: 'Hot',
      perspiration: 'Moderate, mostly on face and neck during headache.',
      sleepAndDreams: 'Difficulty falling asleep before 1 AM due to persistent thoughts of the past.',
      tongueExam: 'Clean, mapped appearance with red patches and cracked lower lip midline.',
      stoolUrine: 'Constipated, dry crumbling hard stool every 2 days.'
    },
    particularsAndModalities: {
      locationOrgans: 'Right temple and supraorbital ridge radiating to occiput.',
      sensation: 'Like tiny hammers beating against the skull bones.',
      aggravations: ['10 AM to 3 PM', 'Bright sunshine / heat', 'Consolation & sympathy', 'Mental exertion', 'Before menses'],
      ameliorations: ['Lying down in a pitch-dark cool room', 'Tight bandage pressed hard on forehead', 'Cold water splash', 'Fasting'],
      concomitants: 'Numbness of tingling in lips and right fingers before headache onset.'
    },
    miasmaticAnalysis: {
      dominantMiasm: 'Psora',
      secondaryMiasm: 'Sycosis',
      psoraWeight: 65,
      sycosisWeight: 25,
      syphilisWeight: 10,
      tubercularWeight: 0,
      notes: 'Strong functional nervous and emotional psora with mapped tongue and grief etiology.'
    },
    repertoryNotes: {
      selectedRubrics: [
        {
          id: 'rub-1',
          chapter: 'Mind',
          rubric: 'Mind - Consolation - Aggravates - Weeping when sympathized with',
          remedyIntensity: 4,
          associatedRemedies: ['Natrum Muriaticum', 'Ignatia Amara', 'Sepia Officinalis']
        },
        {
          id: 'rub-2',
          chapter: 'Head',
          rubric: 'Head - Pain - Sun, exposure to - Throbbing with red face',
          remedyIntensity: 4,
          associatedRemedies: ['Natrum Muriaticum', 'Glonoinum', 'Belladonna']
        },
        {
          id: 'rub-3',
          chapter: 'Stomach',
          rubric: 'Stomach - Desires - Salt and salty food items',
          remedyIntensity: 4,
          associatedRemedies: ['Natrum Muriaticum', 'Phosphorus', 'Medorrhinum']
        },
        {
          id: 'rub-4',
          chapter: 'Generals',
          rubric: 'Generals - Thermal - Hot - Suffocated in warm room',
          remedyIntensity: 3,
          associatedRemedies: ['Natrum Muriaticum', 'Sulphur', 'Pulsatilla Pratensis']
        }
      ],
      differentialDiagnosis: 'Natrum Muriaticum (15/4) > Ignatia (10/3) > Sepia (9/3) > Glonoinum (8/2)',
      totalityOfSymptoms: 'Hot patient + unquenchable thirst + craves salt + < consolation + 10 AM sun headache + grief etiology = Classical Natrum Muriaticum.'
    },
    clinicalDiagnosis: 'Chronic Ophthalmic Sun Migraine with Psychosomatic Dysthymia',
    medicalHistory: {
      chronicConditions: [
        {
          id: 'cond-201-1',
          condition: 'Chronic Migraine with Aura',
          diagnosedYear: '2022',
          status: 'Active',
          treatmentOrMedication: 'Triptans SOS, Magnesium oxide 400mg',
          notes: 'Triggered by sun heat, skipping meals, mental grief.'
        },
        {
          id: 'cond-201-2',
          condition: 'Gastroesophageal Reflux Disease (GERD)',
          diagnosedYear: '2020',
          status: 'Managed',
          treatmentOrMedication: 'Pantoprazole 40mg before breakfast',
          notes: 'Epigastric burning after stress and spicy foods.'
        }
      ],
      pastSurgeries: [
        {
          id: 'surg-201-1',
          procedure: 'Laparoscopic Appendectomy',
          year: '2012',
          hospitalOrSurgeon: 'St. Jude Memorial Hospital',
          anesthesiaComplications: 'Mild post-operative nausea for 24 hours',
          outcome: 'Clean laparoscopic scars, no hernia',
          notes: 'Acute catarrhal appendicitis.'
        }
      ],
      knownAllergies: [
        {
          id: 'alg-201-1',
          allergen: 'Penicillin / Amoxicillin',
          category: 'Drug',
          severity: 'Severe / Anaphylactic',
          reaction: 'Severe urticaria, lip swelling, and bronchospasm',
          notes: 'Occurred at age 21 after dental abscess prescription.'
        },
        {
          id: 'alg-201-2',
          allergen: 'Synthetic Perfumes & Aerosols',
          category: 'Environmental',
          severity: 'Mild',
          reaction: 'Violent sneezing fits, rhinorrhea, frontal headache',
          notes: 'High olfactory hypersensitivity (characteristic psoric modality).'
        }
      ],
      childhoodIllnesses: 'Typhoid fever at age 16; chickenpox at age 7 with normal recovery.',
      vaccinationHistory: 'Complete childhood schedule; mild arm soreness and low grade fever after boosters.',
      familyGeneticHistory: 'Father: Essential hypertension & cerebrovascular stroke at 64; Mother: Primary osteoarthritis knees.',
      habitsAddictions: '2 cups of black tea daily; strictly avoids alcohol; sedentary work at drafting table.',
      generalRemarks: 'High psoric temperament with prominent perfectionism and sensitive nervous system.'
    },
    prescriptions: [
      {
        id: 'rx-301',
        remedyName: 'Natrum Muriaticum',
        potency: '200C',
        vehicle: 'Sugar Globules / Pills #30',
        dosage: '4 pills',
        frequency: 'Single dose (Stat)',
        durationDays: 1,
        instructions: 'Take in morning empty stomach on day 1. Do not brush teeth with menthol toothpaste 30 mins prior.'
      },
      {
        id: 'rx-302',
        remedyName: 'Placebo (Sac Lac)',
        potency: '30C',
        vehicle: 'Sugar Globules / Pills #30',
        dosage: '4 pills TDS',
        frequency: 'Three times daily (TDS)',
        durationDays: 28,
        instructions: 'Daily morning, afternoon, night before meals.'
      }
    ],
    followUps: [
      {
        id: 'fu-401',
        date: '2026-08-10',
        symptomChanges: 'Patient reports 75% reduction in headache frequency. Had only one mild episode on July 28th after long outdoor site visit, lasting only 2 hours instead of 2 days. Energy levels significantly higher. Bowels regular daily.',
        herringsLawAssessment: 'Above downwards (Favorable)',
        vitalEnergy: 'Strong / High',
        prescribedChange: 'Continue Sac Lac placebo 4 pills BD. No repetition of active similimum needed.',
        nextFollowUpDate: '2026-09-15',
        notes: 'Excellent response obeying Herring\'s law; emotional state much lighter.'
      }
    ],
    generalDietaryAdvice: 'Hydrate well, avoid sudden direct midday sun without hat/sunglasses. Avoid raw garlic/strong coffee right after medicine.'
  },
  {
    id: 'case-202',
    patientId: 'pat-102',
    patientName: 'Jonathan Miller',
    caseDate: '2026-08-01',
    caseType: 'Chronic',
    chiefComplaint: {
      duration: '1.5 years',
      onsetDate: 'After being promoted to CFO with 14-hour work days',
      description: 'Severe heartburn, acid regurgitation, bloating 1 hour after eating, spasmodic stomach cramps relieved by hot tea. Wakes up at 3:00 AM unable to sleep.',
      causation: 'Mental strain, sedentary lifestyle, excessive espresso coffee, wine, and irregular spicy dinners.'
    },
    mindDisposition: {
      fearsPhobias: 'Fear of financial loss or professional failure.',
      anxieties: 'High perfectionism, cannot tolerate subordinates making small errors.',
      emotionalState: 'Extremely irritable, quarrelsome, fault-finding, driven workaholic.',
      angerTemperament: 'Violent outbursts when crossed or delayed in traffic.',
      memoryConcentration: 'Sharp analytical mind, overactive thoughts at night.',
      delusionsDreams: 'Dreams of pending deadlines, stock markets, quarreling with board members.',
      socialBehavior: 'Dominant leader, demands swift obedience.'
    },
    physicalGenerals: {
      appetite: 'Ravenous yet easily satisfied with heavy feeling.',
      cravings: ['Spicy food', 'Coffee', 'Rich sauces', 'Alcohol'],
      aversions: ['Boiled vegetables', 'Plain water'],
      thirst: 'Thirst for warm water/drinks',
      thermalState: 'Chilly',
      perspiration: 'Profuse on chest and back during early morning stress.',
      sleepAndDreams: 'Falls asleep late, wakes suddenly at 3 AM with churning thoughts, then sleeps lightly at 6 AM and wakes unrefreshed.',
      tongueExam: 'Thick yellow coating on posterior half of tongue.',
      stoolUrine: 'Ineffectual frequent urging for stool; passes small quantities with straining.'
    },
    particularsAndModalities: {
      locationOrgans: 'Epigastrium, lower esophagus, colon.',
      sensation: 'Like a heavy stone sitting in the stomach; spasmodic constriction.',
      aggravations: ['Early morning upon waking (6-7 AM)', 'Cold dry winds', 'Overeating / spicy food / coffee', 'Mental work'],
      ameliorations: ['Warm drinks & hot soup', 'Unbroken 20 min nap', 'Warm applications', 'Evening at rest'],
      concomitants: 'Spasmodic low backache worse in bed, must sit up to turn over.'
    },
    miasmaticAnalysis: {
      dominantMiasm: 'Psora',
      secondaryMiasm: 'Sycosis',
      psoraWeight: 70,
      sycosisWeight: 20,
      syphilisWeight: 10,
      tubercularWeight: 0,
      notes: 'Classic hyper-functioning Psoric irritability with gastrointestinal dyskinesia.'
    },
    repertoryNotes: {
      selectedRubrics: [
        {
          id: 'rub-5',
          chapter: 'Mind',
          rubric: 'Mind - Irritability - Business affairs, preoccupied with - Snappish',
          remedyIntensity: 4,
          associatedRemedies: ['Nux Vomica', 'Bryonia Alba', 'Chamomilla']
        },
        {
          id: 'rub-6',
          chapter: 'Generals',
          rubric: 'Generals - Thermal - Chilly - Extremely sensitive to draft and cold',
          remedyIntensity: 4,
          associatedRemedies: ['Nux Vomica', 'Hepar Sulphuris Calcareum', 'Arsenicum Album']
        },
        {
          id: 'rub-7',
          chapter: 'Stomach',
          rubric: 'Stomach - Causation - Stimulants, abuse of - Coffee, alcohol, rich spices',
          remedyIntensity: 4,
          associatedRemedies: ['Nux Vomica', 'Pulsatilla Pratensis', 'Carbo Veg']
        }
      ],
      differentialDiagnosis: 'Nux Vomica (16/4) > Lycopodium (11/3) > Bryonia (8/2)',
      totalityOfSymptoms: 'Chilly + ambitious irritable executive + 3 AM insomnia + stimulant abuse + ineffectual urging for stool = Archetypal Nux Vomica.'
    },
    clinicalDiagnosis: 'Hyperchlorhydria with Stress-Induced Gastroesophageal Reflux & Insomnia',
    prescriptions: [
      {
        id: 'rx-303',
        remedyName: 'Nux Vomica',
        potency: '200C',
        vehicle: 'Sugar Globules / Pills #30',
        dosage: '4 pills',
        frequency: 'Once daily (At bedtime)',
        durationDays: 7,
        instructions: 'Take 4 pills at night 30 minutes before sleep for 7 consecutive days, then stop.'
      },
      {
        id: 'rx-304',
        remedyName: 'Placebo (Sac Lac)',
        potency: '30C',
        vehicle: 'Sugar Globules / Pills #30',
        dosage: '4 pills BD',
        frequency: 'Twice daily (Morning & Night)',
        durationDays: 21,
        instructions: 'Take morning and evening after week 1.'
      }
    ],
    followUps: [
      {
        id: 'fu-402',
        date: '2026-08-22',
        symptomChanges: 'Reports dramatic relief in acidity. No heartburn for the past 10 days. Sleeps through the night until 6 AM with deep restorative rest. Urge for stool is now natural and unforced.',
        herringsLawAssessment: 'Inside outwards (Favorable)',
        vitalEnergy: 'Strong / High',
        prescribedChange: 'Keep on Sac Lac placebo for 3 more weeks.',
        nextFollowUpDate: '2026-09-12',
        notes: 'Exceptional rapid response.'
      }
    ],
    generalDietaryAdvice: 'Cut espresso to max 1 small cup in morning. Dinner strictly before 8 PM. 15-minute post-dinner gentle walk.'
  }
];

export const INITIAL_INVENTORY: InventoryItem[] = [
  {
    id: 'inv-001',
    remedyName: 'Arsenicum Album',
    potency: '30C',
    form: 'Dilution',
    currentStock: 8,
    unit: 'Bottles (100ml)',
    minStockAlert: 3,
    batchNo: 'SBL-AA30-982',
    expiryDate: '2029-12-31',
    costPrice: 4.5,
    sellingPrice: 12.0,
    manufacturer: 'Dr. Reckeweg & Co. / SBL'
  },
  {
    id: 'inv-002',
    remedyName: 'Arsenicum Album',
    potency: '200C',
    form: 'Dilution',
    currentStock: 5,
    unit: 'Bottles (100ml)',
    minStockAlert: 2,
    batchNo: 'SBL-AA200-431',
    expiryDate: '2030-05-31',
    costPrice: 5.0,
    sellingPrice: 14.0,
    manufacturer: 'Schwabe Germany'
  },
  {
    id: 'inv-003',
    remedyName: 'Nux Vomica',
    potency: '200C',
    form: 'Dilution',
    currentStock: 12,
    unit: 'Bottles (100ml)',
    minStockAlert: 4,
    batchNo: 'NV200-8812',
    expiryDate: '2030-01-15',
    costPrice: 5.2,
    sellingPrice: 15.0,
    manufacturer: 'Dr. Reckeweg & Co.'
  },
  {
    id: 'inv-004',
    remedyName: 'Natrum Muriaticum',
    potency: '200C',
    form: 'Dilution',
    currentStock: 9,
    unit: 'Bottles (100ml)',
    minStockAlert: 3,
    batchNo: 'NM200-1109',
    expiryDate: '2029-08-20',
    costPrice: 4.8,
    sellingPrice: 13.5,
    manufacturer: 'Schwabe Germany'
  },
  {
    id: 'inv-005',
    remedyName: 'Pulsatilla Pratensis',
    potency: '30C',
    form: 'Dilution',
    currentStock: 2, // Low stock alert trigger!
    unit: 'Bottles (100ml)',
    minStockAlert: 4,
    batchNo: 'PUL30-741',
    expiryDate: '2028-11-30',
    costPrice: 4.5,
    sellingPrice: 12.0,
    manufacturer: 'SBL Homeopathy'
  },
  {
    id: 'inv-006',
    remedyName: 'Thuja Occidentalis',
    potency: 'Mother Tincture (Q)',
    form: 'Mother Tincture',
    currentStock: 1, // Low stock alert!
    unit: 'Bottles (450ml)',
    minStockAlert: 3,
    batchNo: 'THUQ-902',
    expiryDate: '2029-04-10',
    costPrice: 18.0,
    sellingPrice: 38.0,
    manufacturer: 'Schwabe Germany'
  },
  {
    id: 'inv-007',
    remedyName: 'Rhus Toxicodendron',
    potency: '200C',
    form: 'Dilution',
    currentStock: 7,
    unit: 'Bottles (100ml)',
    minStockAlert: 3,
    batchNo: 'RHUS200-44',
    expiryDate: '2030-03-22',
    costPrice: 5.0,
    sellingPrice: 14.0,
    manufacturer: 'Dr. Reckeweg & Co.'
  },
  {
    id: 'inv-008',
    remedyName: 'Lycopodium Clavatum',
    potency: 'LM 1',
    form: 'Dilution',
    currentStock: 6,
    unit: 'Bottles (30ml)',
    minStockAlert: 2,
    batchNo: 'LYCLM1-02',
    expiryDate: '2031-01-01',
    costPrice: 8.5,
    sellingPrice: 22.0,
    manufacturer: 'Hahnemann Laboratories'
  },
  {
    id: 'inv-009',
    remedyName: 'Grade-A Cane Sugar Blank Globules (#30)',
    potency: '30C',
    form: 'Blank Globules',
    currentStock: 18,
    unit: 'Kg',
    minStockAlert: 5,
    batchNo: 'GLOB30-BATCH9',
    expiryDate: '2032-12-31',
    costPrice: 6.0,
    sellingPrice: 14.0,
    manufacturer: 'Standard Pharmaceutical Excipients'
  },
  {
    id: 'inv-010',
    remedyName: 'Extra Neutral Dispensing Alcohol (95% v/v)',
    potency: 'Mother Tincture (Q)',
    form: 'Dispensing Alcohol',
    currentStock: 4, // Low stock!
    unit: 'Bottles (450ml)',
    minStockAlert: 6,
    batchNo: 'ENA95-2026A',
    expiryDate: '2031-06-30',
    costPrice: 12.0,
    sellingPrice: 25.0,
    manufacturer: 'Pure Grain Distillers'
  }
];

export const INITIAL_INVOICES: Invoice[] = [
  {
    id: 'inv-801',
    invoiceNo: 'INV-2026-081',
    patientId: 'pat-101',
    patientName: 'Eleanor Sterling',
    date: '2026-07-12',
    items: [
      { description: 'Classical Homeopathic Comprehensive Case Taking (90 mins)', quantity: 1, unitPrice: 120, total: 120 },
      { description: 'Natrum Muriaticum 200C + 1 Month Sac Lac Dispensary Kit', quantity: 1, unitPrice: 35, total: 35 }
    ],
    consultationFee: 120,
    medicineFee: 35,
    otherCharges: 0,
    subtotal: 155,
    discount: 10,
    totalAmount: 145,
    paidAmount: 145,
    balanceDue: 0,
    paymentStatus: 'Paid',
    paymentMode: 'Online / Bank Transfer / UPI',
    notes: 'Paid via Visa card transaction #8942.'
  },
  {
    id: 'inv-802',
    invoiceNo: 'INV-2026-082',
    patientId: 'pat-102',
    patientName: 'Jonathan Miller',
    date: '2026-08-01',
    items: [
      { description: 'Classical Homeopathic Chronic Consultation & Case Analysis', quantity: 1, unitPrice: 120, total: 120 },
      { description: 'Nux Vomica 200C + Monthly Gastric Support Dispensary Kit', quantity: 1, unitPrice: 40, total: 40 }
    ],
    consultationFee: 120,
    medicineFee: 40,
    otherCharges: 0,
    subtotal: 160,
    discount: 0,
    totalAmount: 160,
    paidAmount: 160,
    balanceDue: 0,
    paymentStatus: 'Paid',
    paymentMode: 'Online / Bank Transfer / UPI',
    notes: 'UPI instant settlement.'
  },
  {
    id: 'inv-803',
    invoiceNo: 'INV-2026-083',
    patientId: 'pat-103',
    patientName: 'Clara Oswald-Bennett',
    date: '2026-08-10',
    items: [
      { description: 'Classical Constitutional Case Taking & Miasmatic Analysis', quantity: 1, unitPrice: 120, total: 120 },
      { description: 'Pulsatilla Pratensis 30C Dispensing Drops & Globules', quantity: 1, unitPrice: 30, total: 30 }
    ],
    consultationFee: 120,
    medicineFee: 30,
    otherCharges: 0,
    subtotal: 150,
    discount: 0,
    totalAmount: 150,
    paidAmount: 100,
    balanceDue: 50,
    paymentStatus: 'Partial',
    paymentMode: 'Cash Payment',
    notes: 'Patient paid $100 cash; $50 remaining due on next visit.'
  },
  {
    id: 'inv-804',
    invoiceNo: 'INV-2026-084',
    patientId: 'pat-104',
    patientName: 'Liam Harrington',
    date: '2026-08-18',
    items: [
      { description: 'Pediatric Acute & Constitutional Homeopathic Assessment', quantity: 1, unitPrice: 90, total: 90 },
      { description: 'Arsenic Album 30C + Ipecac 30C Acute Bronchial Pack', quantity: 1, unitPrice: 28, total: 28 }
    ],
    consultationFee: 90,
    medicineFee: 28,
    otherCharges: 0,
    subtotal: 118,
    discount: 0,
    totalAmount: 118,
    paidAmount: 118,
    balanceDue: 0,
    paymentStatus: 'Paid',
    paymentMode: 'Online / Bank Transfer / UPI',
    notes: 'Paid via Debit Card.'
  },
  {
    id: 'inv-805',
    invoiceNo: 'INV-2026-085',
    patientId: 'pat-105',
    patientName: 'Arthur Pendelton',
    date: '2026-08-20',
    items: [
      { description: 'Geriatric Orthopedic Homeopathic Case Consultation', quantity: 1, unitPrice: 120, total: 120 },
      { description: 'Rhus Tox 200C + Ruta G 30C + External Arnica Oil', quantity: 1, unitPrice: 45, total: 45 }
    ],
    consultationFee: 120,
    medicineFee: 45,
    otherCharges: 0,
    subtotal: 165,
    discount: 15,
    totalAmount: 150,
    paidAmount: 0,
    balanceDue: 150,
    paymentStatus: 'Pending',
    paymentMode: 'Online / Bank Transfer / UPI',
    notes: 'Awaiting online bank transfer / wire receipt.'
  }
];

export const INITIAL_EXPENSES: Expense[] = [
  {
    id: 'exp-501',
    category: 'Rent',
    date: '2026-08-01',
    amount: 1250,
    paymentMethod: 'Online / Bank Transfer / UPI',
    description: 'August 2026 Clinic Lease (Medical Plaza Suite 402)',
    vendor: 'Evergreen Commercial Real Estate Corp',
    receiptNumber: 'LEASE-AUG-2026'
  },
  {
    id: 'exp-502',
    category: 'Remedies/Bottles',
    date: '2026-08-04',
    amount: 430,
    paymentMethod: 'Online / Bank Transfer / UPI',
    description: 'Bulk order of Schwabe German Dilutions, #30 Sugar Globules, Amber glass dropper bottles',
    vendor: 'Schwabe German Homeo Depot',
    receiptNumber: 'PO-SCHW-883'
  },
  {
    id: 'exp-503',
    category: 'Staff Salary',
    date: '2026-08-05',
    amount: 850,
    paymentMethod: 'Online / Bank Transfer / UPI',
    description: 'Clinic Receptionist & Dispensary Assistant Monthly Stipend',
    vendor: 'Maria Garcia (Dispensary Tech)',
    receiptNumber: 'PAYROLL-AUG-01'
  },
  {
    id: 'exp-504',
    category: 'Electricity/Wifi',
    date: '2026-08-08',
    amount: 145,
    paymentMethod: 'Online / Bank Transfer / UPI',
    description: 'High-speed fiber internet and clinic air conditioning power bill',
    vendor: 'Metro Power & City Fiber',
    receiptNumber: 'UTIL-2026-08'
  },
  {
    id: 'exp-505',
    category: 'Equipment/Clinic Supplies',
    date: '2026-08-14',
    amount: 95,
    paymentMethod: 'Cash Payment',
    description: 'Digital BP monitor cuffs, examination paper rolls, tongue depressors, sanitize wipes',
    vendor: 'MedTech Supplies Co.',
    receiptNumber: 'MT-49201'
  },
  {
    id: 'exp-506',
    category: 'Marketing',
    date: '2026-08-16',
    amount: 110,
    paymentMethod: 'Online / Bank Transfer / UPI',
    description: 'Local wellness newsletter sponsorship and Google business profile ads',
    vendor: 'HealthLine Local Ads',
    receiptNumber: 'AD-2026-AUG'
  }
];

const getTodayFormatted = () => new Date().toISOString().slice(0, 10);
const getRelativeDateFormatted = (daysOffset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().slice(0, 10);
};

export const INITIAL_APPOINTMENTS: Appointment[] = [
  {
    id: 'apt-001',
    patientId: 'pat-101',
    patientRegNo: 'HC-2026-001',
    patientName: 'Eleanor Sterling',
    contact: '+1 (555) 234-8901',
    email: 'eleanor.sterling@example.com',
    age: 38,
    gender: 'Female',
    patientType: 'Follow-up',
    appointmentDate: getTodayFormatted(),
    appointmentTime: '10:00 AM',
    durationMinutes: 30,
    reason: 'Follow-up evaluation for chronic ophthalmic migraine & Natrum Mur response',
    doctorName: 'Dr. Samuel Vance, M.D. (Homeo)',
    status: 'Scheduled',
    notes: 'Check mapped tongue and recurrence of headache after sun exposure.',
    createdAt: '2026-08-20T09:00:00.000Z'
  },
  {
    id: 'apt-002',
    patientName: 'Harrison Ford-Cole',
    contact: '+1 (555) 789-1122',
    email: 'harrison.cole@example.org',
    age: 52,
    gender: 'Male',
    patientType: 'New Patient',
    appointmentDate: getTodayFormatted(),
    appointmentTime: '11:30 AM',
    durationMinutes: 45,
    reason: 'First consultation: Chronic lumbar spondylosis with sciatica left leg',
    doctorName: 'Dr. Samuel Vance, M.D. (Homeo)',
    status: 'Scheduled',
    notes: 'Walk-in referral from Dr. Mark Sterling. Needs comprehensive classical case intake.',
    createdAt: '2026-08-22T14:15:00.000Z'
  },
  {
    id: 'apt-003',
    patientId: 'pat-102',
    patientRegNo: 'HC-2026-002',
    patientName: 'Jonathan Miller',
    contact: '+1 (555) 345-6712',
    email: 'j.miller@finserve.net',
    age: 45,
    gender: 'Male',
    patientType: 'Follow-up',
    appointmentDate: getTodayFormatted(),
    appointmentTime: '03:30 PM',
    durationMinutes: 30,
    reason: 'Follow-up: 3 AM insomnia, GERD & Nux Vomica 200 review',
    doctorName: 'Dr. Samuel Vance, M.D. (Homeo)',
    status: 'Scheduled',
    notes: 'Assess bowel movement regulation and caffeine reduction.',
    createdAt: '2026-08-21T11:00:00.000Z'
  },
  {
    id: 'apt-004',
    patientName: 'Maya Lin-Patel',
    contact: '+1 (555) 890-4433',
    email: 'maya.patel@designstudio.io',
    age: 26,
    gender: 'Female',
    patientType: 'New Patient',
    appointmentDate: getRelativeDateFormatted(1), // Tomorrow
    appointmentTime: '10:30 AM',
    durationMinutes: 45,
    reason: 'Initial consultation: Recurrent urticaria and severe dermatographia',
    doctorName: 'Dr. Samuel Vance, M.D. (Homeo)',
    status: 'Scheduled',
    notes: 'Allergy history and emotional stress triggers to be recorded.',
    createdAt: '2026-08-23T10:00:00.000Z'
  },
  {
    id: 'apt-005',
    patientId: 'pat-103',
    patientRegNo: 'HC-2026-003',
    patientName: 'Clara Oswald-Bennett',
    contact: '+1 (555) 456-7823',
    email: 'clara.oswald@brightfuture.edu',
    age: 29,
    gender: 'Female',
    patientType: 'Follow-up',
    appointmentDate: getRelativeDateFormatted(1), // Tomorrow
    appointmentTime: '02:00 PM',
    durationMinutes: 30,
    reason: 'Follow-up: Oligomenorrhea and allergic rhinitis on Pulsatilla 200',
    doctorName: 'Dr. Samuel Vance, M.D. (Homeo)',
    status: 'Scheduled',
    notes: 'Check menstrual cycle regularity and nasal discharge quality.',
    createdAt: '2026-08-22T16:30:00.000Z'
  },
  {
    id: 'apt-006',
    patientId: 'pat-104',
    patientRegNo: 'HC-2026-004',
    patientName: 'Marcus Vance',
    contact: '+1 (555) 567-8934',
    email: 'marcus.vance@constructcorp.com',
    age: 41,
    gender: 'Male',
    patientType: 'Follow-up',
    appointmentDate: getRelativeDateFormatted(3),
    appointmentTime: '11:00 AM',
    durationMinutes: 30,
    reason: 'Follow-up: Chronic bilateral knee stiffness & Rhus Tox assessment',
    doctorName: 'Dr. Samuel Vance, M.D. (Homeo)',
    status: 'Scheduled',
    notes: 'First motion vs continuous motion aggravation assessment.',
    createdAt: '2026-08-20T12:00:00.000Z'
  }
];

export const INITIAL_DATABASE: AppDatabaseSchema = {
  version: '1.0.0',
  timestamp: new Date().toISOString(),
  clinicSettings: INITIAL_CLINIC_SETTINGS,
  patients: INITIAL_PATIENTS,
  cases: INITIAL_CASES,
  appointments: INITIAL_APPOINTMENTS,
  inventory: INITIAL_INVENTORY,
  invoices: INITIAL_INVOICES,
  expenses: INITIAL_EXPENSES
};
