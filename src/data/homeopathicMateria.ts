export interface RemedyInfo {
  name: string;
  commonName: string;
  thermal: 'Chilly' | 'Hot' | 'Ambithermal';
  thirst: string;
  miasm: 'Psora' | 'Sycosis' | 'Syphilis' | 'Tubercular';
  keynotes: string[];
  modalities: {
    aggravations: string[];
    ameliorations: string[];
  };
  commonPotencies: string[];
  clinicalUses: string[];
}

export const COMMON_REMEDIES: RemedyInfo[] = [
  {
    name: 'Aconitum Napellus',
    commonName: 'Monkshood',
    thermal: 'Chilly',
    thirst: 'Unquenchable thirst for cold water',
    miasm: 'Psora',
    keynotes: ['Sudden intense onset', 'Great fear of death and anxiety', 'Restlessness with agonizing panic', 'Complaints from dry cold winds'],
    modalities: {
      aggravations: ['Around midnight', 'Dry cold wind', 'Warm room', 'Lying on affected side'],
      ameliorations: ['Open air', 'Rest', 'Warm perspiration']
    },
    commonPotencies: ['30C', '200C', '1M'],
    clinicalUses: ['Acute sudden fever', 'Panic attacks', 'Initial stage of croup', 'Shock from injury']
  },
  {
    name: 'Arnica Montana',
    commonName: 'Leopard\'s Bane / Mountain Daisy',
    thermal: 'Chilly',
    thirst: 'Moderate',
    miasm: 'Psora',
    keynotes: ['Sore, bruised, lame feeling all over', 'Bed feels too hard', 'Says "I am fine, send the doctor away"', 'Head hot and body cold'],
    modalities: {
      aggravations: ['Least touch', 'Motion', 'Damp cold', 'Rest'],
      ameliorations: ['Lying with head low', 'Resting quietly']
    },
    commonPotencies: ['30C', '200C', '1M', '10M'],
    clinicalUses: ['Trauma & contusions', 'Post-surgical healing', 'Muscle sprain', 'Hematoma']
  },
  {
    name: 'Arsenicum Album',
    commonName: 'White Arsenic oxide',
    thermal: 'Chilly',
    thirst: 'Thirst for small sips of water at frequent intervals',
    miasm: 'Psora',
    keynotes: ['Burning pains relieved by heat', 'Great anguish and fastidiousness', 'Midnight aggravation (1-2 AM)', 'Extreme physical weakness out of proportion to disease'],
    modalities: {
      aggravations: ['Midnight to 2 AM', 'Cold drinks/food', 'Cold air', 'Seashore'],
      ameliorations: ['Warm drinks', 'Hot applications', 'Wrapping up head', 'Elevating head']
    },
    commonPotencies: ['30C', '200C', '1M', 'LM 1'],
    clinicalUses: ['Gastroenteritis / Food poisoning', 'Asthma', 'Psoriasis / Eczema', 'Anxiety disorders']
  },
  {
    name: 'Belladonna',
    commonName: 'Deadly Nightshade',
    thermal: 'Hot',
    thirst: 'Thirstless or desires sips of lemon water',
    miasm: 'Psora',
    keynotes: ['Sudden violent onset', 'Throbbing violent headache with red flushed face', 'Dilated pupils and glassy eyes', 'Extreme sensitivity to light, noise, jar'],
    modalities: {
      aggravations: ['3 PM', 'Touch', 'Jarring', 'Noise', 'Draft on head'],
      ameliorations: ['Rest in dark quiet room', 'Standing or sitting erect']
    },
    commonPotencies: ['30C', '200C', '1M'],
    clinicalUses: ['High inflammatory fever', 'Throbbing migraine', 'Tonsillitis', 'Sunstroke']
  },
  {
    name: 'Bryonia Alba',
    commonName: 'White Bryony',
    thermal: 'Hot',
    thirst: 'Great thirst for large quantities at long intervals',
    miasm: 'Psora',
    keynotes: ['Aggravation from the slightest motion', 'Amelioration from absolute rest and hard pressure', 'Stitching tearing pains', 'Dryness of all mucous membranes'],
    modalities: {
      aggravations: ['Any motion', 'Warm weather', '9 PM', 'Morning on waking'],
      ameliorations: ['Lying on painful side', 'Hard pressure', 'Cold drinks', 'Complete rest']
    },
    commonPotencies: ['30C', '200C', '1M'],
    clinicalUses: ['Pleurisy / Bronchitis', 'Rheumatoid arthritis', 'Dry painful cough', 'Constipation with dry hard stool']
  },
  {
    name: 'Calcarea Carbonica',
    commonName: 'Calcium Carbonate / Oyster Shell',
    thermal: 'Chilly',
    thirst: 'Desires cold drinks and ice water',
    miasm: 'Psora',
    keynotes: ['Fair, fat, flabby, perspiring easily', 'Profuse sweat on head during sleep wetting pillow', 'Craving for boiled eggs, chalk, earth', 'Apprehensive of losing mind or contagious disease'],
    modalities: {
      aggravations: ['Cold and damp weather', 'Physical exertion', 'Ascending stairs', 'Full moon'],
      ameliorations: ['Dry weather', 'Lying on painful side', 'Loose clothing']
    },
    commonPotencies: ['30C', '200C', '1M', 'LM 1'],
    clinicalUses: ['Delayed milestones / Rickets', 'Obesity & thyroid imbalance', 'Recurrent URI in children', 'Osteoarthritis']
  },
  {
    name: 'Causticum',
    commonName: 'Hahnemann\'s Tinctura Acris',
    thermal: 'Chilly',
    thirst: 'Thirst for cold water which relieves',
    miasm: 'Sycosis',
    keynotes: ['Intense sympathy for suffering of others', 'Paralytic weakness of single parts (eyelids, bladder, vocal cords)', 'Cannot tolerate injustice', 'Warts near nails'],
    modalities: {
      aggravations: ['Clear fine weather', 'Dry cold air', 'Drafts', 'Extremes of temperature'],
      ameliorations: ['Damp wet weather', 'Warm bed', 'Drinking cold water']
    },
    commonPotencies: ['30C', '200C', '1M'],
    clinicalUses: ['Bell\'s palsy / Facial paralysis', 'Urinary incontinence on coughing', 'Vocal cord hoarseness', 'Old burn scars']
  },
  {
    name: 'Chamomilla',
    commonName: 'German Chamomile',
    thermal: 'Hot',
    thirst: 'Thirst for cold water during heat',
    miasm: 'Psora',
    keynotes: ['Extreme irritability, snappish, impatient', 'Pains seem unendurable, drives to despair', 'Child must be carried to be pacified', 'One cheek red and hot, other pale and cold'],
    modalities: {
      aggravations: ['9 PM to midnight', 'Anger / coffee', 'Warmth', 'Wind'],
      ameliorations: ['Being carried around', 'Mild warm weather', 'Fasting']
    },
    commonPotencies: ['30C', '200C'],
    clinicalUses: ['Difficult infant dentition', 'Otitis media in screaming children', 'Infantile colic', 'Dysmenorrhea with extreme anger']
  },
  {
    name: 'China Officinalis (Cinchona)',
    commonName: 'Peruvian Bark',
    thermal: 'Chilly',
    thirst: 'Thirstless during chill, thirsty during sweat',
    miasm: 'Psora',
    keynotes: ['Ailments from loss of vital fluids (blood, semen, diarrhea)', 'Flatulence with whole abdomen bloated, not relieved by passing gas', 'Oversensitive to light touch but relieved by hard pressure', 'Periodic fevers with distinct stages'],
    modalities: {
      aggravations: ['Slightest touch / draft', 'Every other day', 'Loss of vital fluids', 'After eating fruit'],
      ameliorations: ['Hard pressure', 'Doubling up', 'Warm room']
    },
    commonPotencies: ['Mother Tincture (Q)', '30C', '200C', '1M'],
    clinicalUses: ['Post-illness exhaustion & anemia', 'Tympanites / Chronic flatulence', 'Intermittent malaria/fever', 'Chronic diarrhea']
  },
  {
    name: 'Gelsemium Sempervirens',
    commonName: 'Yellow Jasmine',
    thermal: 'Ambithermal',
    thirst: 'Thirstless even during high fever',
    miasm: 'Psora',
    keynotes: ['Dullness, Dizziness, Drowsiness, Debility (The 4 Ds)', 'Anticipatory anxiety causing trembling and diarrhea (stage fright)', 'Heavy eyelids, can barely keep eyes open', 'Band sensation around head with occipital headache'],
    modalities: {
      aggravations: ['Bad news / anticipation', 'Damp warm weather', '10 AM', 'Motion'],
      ameliorations: ['Profuse urination', 'Open air', 'Continuous slow motion', 'Bending forward']
    },
    commonPotencies: ['30C', '200C', '1M'],
    clinicalUses: ['Influenza with body aches', 'Exam / stage fright', 'Occipital migraine', 'Chronic fatigue syndrome']
  },
  {
    name: 'Hepar Sulphuris Calcareum',
    commonName: 'Calcium Sulphide',
    thermal: 'Chilly',
    thirst: 'Desires warm drinks and vinegar/pickles',
    miasm: 'Psora',
    keynotes: ['Hypersensitive to cold draft - cannot uncover a hand', 'Pains like sticking splinters or fish bones', 'Violent irritability, impulsive anger', 'Every little cut or injury suppurates with offensive pus'],
    modalities: {
      aggravations: ['Cold dry wind', 'Uncovering', 'Touching', 'Lying on painful side'],
      ameliorations: ['Warmth of fire', 'Wrapping head thickly', 'Damp wet weather']
    },
    commonPotencies: ['6C', '30C', '200C', '1M'],
    clinicalUses: ['Peritonsillar abscess (Quinsy)', 'Croupy cough', 'Painful acne / Furuncles', 'Sinusitis with thick yellow discharge']
  },
  {
    name: 'Ignatia Amara',
    commonName: 'St. Ignatius Bean',
    thermal: 'Ambithermal',
    thirst: 'Thirst only during fever chill',
    miasm: 'Psora',
    keynotes: ['Ailments from sudden grief, heartbreak, emotional shock', 'Paradoxical symptoms (sore throat better swallowing solids)', 'Frequent involuntary deep sighing', 'Globus hystericus - lump in throat'],
    modalities: {
      aggravations: ['Emotions / grief / consolation', 'Coffee and tobacco', 'Open air', 'Cold winds'],
      ameliorations: ['Warmth', 'While eating', 'Changing position', 'Hard pressure']
    },
    commonPotencies: ['30C', '200C', '1M', '10M'],
    clinicalUses: ['Acute grief & bereavement', 'Hysterical aphonia / conversion', 'Stress headache', 'Emotional insomnia']
  },
  {
    name: 'Lachesis Mutus',
    commonName: 'Bushmaster Snake Venom',
    thermal: 'Hot',
    thirst: 'Thirst for cold drinks or thirstless',
    miasm: 'Syphilis',
    keynotes: ['Left-sided complaints or spreading left to right', 'Cannot bear anything tight around neck or waist', 'Loquacious, jumping from topic to topic with intense jealousy', 'Sleep into aggravation - wakes choking or worse'],
    modalities: {
      aggravations: ['After sleep', 'Morning', 'Warmth / hot bath', 'Tight clothing', 'Suppression of discharges'],
      ameliorations: ['Appearance of normal discharge (menses, sweating)', 'Open cold air', 'Cold drinks']
    },
    commonPotencies: ['30C', '200C', '1M', '10M'],
    clinicalUses: ['Menopausal hot flashes & mood swings', 'Left sided quinsy / tonsillitis', 'Hypertension with purplish hue', 'Varicose ulcers']
  },
  {
    name: 'Lycopodium Clavatum',
    commonName: 'Club Moss',
    thermal: 'Chilly',
    thirst: 'Thirst for warm drinks; cold drinks cause pain',
    miasm: 'Psora',
    keynotes: ['Right-sided symptoms moving to left', 'Aggravation 4 PM to 8 PM', 'Lack of self-confidence yet tyrannical at home', 'Great flatulence, fullness after taking a few mouthfuls'],
    modalities: {
      aggravations: ['4 to 8 PM', 'Cold food and drinks', 'Right side', 'Tight belt around waist'],
      ameliorations: ['Warm drinks and warm food', 'Slow motion in cool air', 'Unfastening clothes', 'Eructations']
    },
    commonPotencies: ['30C', '200C', '1M', 'LM 1', 'LM 2'],
    clinicalUses: ['GERD & dyspepsia', 'Liver / Gallbladder dysfunction', 'Kidney calculi (right sided)', 'Premature aging & hair loss']
  },
  {
    name: 'Medorrhinum',
    commonName: 'Gonorrheal Nosode',
    thermal: 'Hot',
    thirst: 'Craves ice and ice-cold water',
    miasm: 'Sycosis',
    keynotes: ['Always in a hurry, time moves too slowly', 'Wild, impulsive, anxious, passionate', 'Sleeps on abdomen or in knee-chest position', 'Craving for salt, sweets, sour fruits, oranges'],
    modalities: {
      aggravations: ['Daytime (sunrise to sunset)', 'Damp humid weather', 'Thinking of ailments'],
      ameliorations: ['Seashore', 'Lying on stomach', 'Damp weather', 'Profuse urination']
    },
    commonPotencies: ['200C', '1M', '10M'],
    clinicalUses: ['Chronic sycotic asthma', 'Recurrent pelvic inflammatory disease', 'Juvenile arthritis', 'ADHD in restless children']
  },
  {
    name: 'Mercurius Solubilis',
    commonName: 'Hahnemann\'s Soluble Quicksilver',
    thermal: 'Ambithermal',
    thirst: 'Great thirst with moist mouth and profuse salivation',
    miasm: 'Syphilis',
    keynotes: ['Profuse offensive night sweat that gives no relief', 'Large flabby tongue showing imprints of teeth', 'Night aggravation of all symptoms', 'Tremors of hands and speech hesitation'],
    modalities: {
      aggravations: ['Night', 'Warmth of bed', 'Cold damp weather', 'Perspiration'],
      ameliorations: ['Moderate uniform temperature', 'Resting during day']
    },
    commonPotencies: ['30C', '200C', '1M'],
    clinicalUses: ['Ulcerative stomatitis', 'Purulent tonsillitis', 'Dysentery with tenesmus', 'Chronic gingivitis & pyorrhea']
  },
  {
    name: 'Natrum Muriaticum',
    commonName: 'Sodium Chloride / Rock Salt',
    thermal: 'Hot',
    thirst: 'Unquenchable thirst for cold water',
    miasm: 'Psora',
    keynotes: ['Ailments from suppressed grief, disappointment in love', 'Weeping aggravated by consolation (rejects sympathy)', 'Craving for salt and salty foods', 'Mapped tongue / crack in middle of lower lip', 'Hammering throbbing headache worse 10 AM to 3 PM with sun'],
    modalities: {
      aggravations: ['10 AM to 11 AM', 'Sun heat', 'Consolation', 'Seashore (in some)'],
      ameliorations: ['Open cool air', 'Lying on painful side', 'Fasting', 'Tight clothing']
    },
    commonPotencies: ['30C', '200C', '1M', 'LM 1', 'LM 6'],
    clinicalUses: ['Chronic sun migraine', 'Alopecia areata & dandruff', 'Herpes labialis', 'Depression & melancholia']
  },
  {
    name: 'Nux Vomica',
    commonName: 'Poison Nut',
    thermal: 'Chilly',
    thirst: 'Thirst for beer, stimulants, water during chill',
    miasm: 'Psora',
    keynotes: ['High-strung, irritable, ambitious workaholic', 'Frequent ineffectual urge for stool and urination', 'Abuse of stimulants (coffee, alcohol, rich spicy food)', 'Very sensitive to drafts of cold air, noise, light'],
    modalities: {
      aggravations: ['Morning (early upon waking)', 'Cold dry wind', 'Overeating & stimulants', 'Mental exertion'],
      ameliorations: ['Evening', 'Warm room', 'Unbroken nap / rest', 'Warm wet weather']
    },
    commonPotencies: ['30C', '200C', '1M', '10M'],
    clinicalUses: ['Gastritis / Hangover / Acid peptic disease', 'Irritable Bowel Syndrome (IBS)', 'Hemorrhoids', 'Lumbago & insomnia']
  },
  {
    name: 'Phosphorus',
    commonName: 'Elemental Phosphorus',
    thermal: 'Chilly',
    thirst: 'Craves ice-cold drinks which are vomited as soon as they become warm in stomach',
    miasm: 'Tubercular',
    keynotes: ['Friendly, affectionate, clairvoyant, fears thunderstorms and dark', 'Hemorrhagic tendency with bright red profuse blood', 'Burning pains in spine, palms, chest', 'Craves ice cream, cold foods, salt, spicy dishes'],
    modalities: {
      aggravations: ['Lying on left side', 'Twilight to midnight', 'Thunderstorms', 'Weather changes'],
      ameliorations: ['Cold food and ice cream', 'Sleep even short nap', 'Rubbing and massage', 'Dark quiet room']
    },
    commonPotencies: ['30C', '200C', '1M', 'LM 1'],
    clinicalUses: ['Epistaxis & bleeding disorders', 'Pneumonia / Bronchitis', 'Fatty liver infiltration', 'Vocal strain & laryngitis']
  },
  {
    name: 'Pulsatilla Pratensis',
    commonName: 'Wind Flower / Pasque Flower',
    thermal: 'Hot',
    thirst: 'Completely Thirstless in almost all complaints',
    miasm: 'Psora',
    keynotes: ['Gentle, mild, yielding disposition with easy weeping', 'Relieved by consolation and affection', 'Ever-changing, wandering symptoms', 'Thick, bland, yellowish-green discharges', 'Craves open air, suffocates in warm stuffy rooms'],
    modalities: {
      aggravations: ['Warm closed room', 'Rich fatty pastry food', 'Evening', 'Lying on left side'],
      ameliorations: ['Open cool fresh air', 'Slow gentle walking', 'Cold applications', 'Consolation']
    },
    commonPotencies: ['30C', '200C', '1M', 'LM 1'],
    clinicalUses: ['Amenorrhea / Menstrual irregularity', 'Allergic rhinitis & otitis', 'Indigestion from fatty pork/pastries', 'Varicose veins in pregnancy']
  },
  {
    name: 'Rhus Toxicodendron',
    commonName: 'Poison Ivy',
    thermal: 'Chilly',
    thirst: 'Thirst for sips of cold water or milk',
    miasm: 'Psora',
    keynotes: ['Aggravated on first motion, ameliorated by continued motion', 'Restlessness - must constantly change position', 'Ailments from getting wet while perspiring', 'Red triangular tip on coated tongue'],
    modalities: {
      aggravations: ['First movement', 'Rest', 'Cold damp rainy weather', 'Night in bed'],
      ameliorations: ['Continued motion', 'Hot bath & heat', 'Dry warm weather', 'Hard pressure']
    },
    commonPotencies: ['30C', '200C', '1M'],
    clinicalUses: ['Sciatica & Lumbar spondylosis', 'Sprains & muscle strains', 'Herpes zoster', 'Rheumatoid stiffness']
  },
  {
    name: 'Sepia Officinalis',
    commonName: 'Cuttlefish Inky Juice',
    thermal: 'Chilly',
    thirst: 'Thirstless or moderate',
    miasm: 'Psora',
    keynotes: ['Indifference to loved ones and family affairs', 'Bearing down sensation in pelvic organs (crosses legs)', 'Yellow-brown saddle across bridge of nose (Chloasma)', 'Aversion to meat and smell of cooking food', 'Ameliorated by vigorous exercise and fast dancing'],
    modalities: {
      aggravations: ['Morning & evening', 'Cold laundry water', 'Before menses', 'Consolation'],
      ameliorations: ['Vigorous violent exercise', 'Crossing legs tight', 'Warmth of bed', 'Eating small meals']
    },
    commonPotencies: ['30C', '200C', '1M', 'LM 1'],
    clinicalUses: ['Uterine prolapse / Leucorrhea', 'PCOS & hormonal melasma', 'Postpartum depression', 'Recurrent UTI in women']
  },
  {
    name: 'Silicea (Silica)',
    commonName: 'Pure Flint',
    thermal: 'Chilly',
    thirst: 'Moderate thirst',
    miasm: 'Psora',
    keynotes: ['Lack of moral and physical stamina (grit)', 'Yielding yet obstinate in opinion', 'Offensive profuse foot sweat that ruins socks', 'Expulsion of foreign bodies (splinters, needles) from tissues', 'Wears warm hat even in summer'],
    modalities: {
      aggravations: ['Cold air / drafts', 'Uncovering head', 'During new/full moon', 'Lying on left side'],
      ameliorations: ['Wrapping up head warmly', 'Hot room', 'Summer warmth', 'Profuse urination']
    },
    commonPotencies: ['30C', '200C', '1M', '10M'],
    clinicalUses: ['Chronic suppurating fistulae', 'Ingrown toenails & paronychia', 'Poorly absorbed BCG scars', 'Chronic sinusitis with blocked Eustachian tube']
  },
  {
    name: 'Sulphur',
    commonName: 'Sublimed Sulphur (Brimstone)',
    thermal: 'Hot',
    thirst: 'Great thirst for cold beer or ice water',
    miasm: 'Psora',
    keynotes: ['King of Anti-psorics', 'Philosophical ragged genius, averse to bathing', 'Burning sensations (soles of feet stick out of bed covers at night)', 'Empty sinking sensation in stomach at 11 AM', 'Red orifices (lips, eyelids, anus)'],
    modalities: {
      aggravations: ['Warmth of bed', 'Bathing/washing with water', 'Standing long', '11 AM'],
      ameliorations: ['Dry warm open air', 'Lying on right side', 'Motion']
    },
    commonPotencies: ['30C', '200C', '1M', 'LM 1', 'LM 3'],
    clinicalUses: ['Chronic relapsing eczema & psoriasis', 'Asthma alternating with skin eruptions', 'Chronic hemorrhoids & anal pruritus', 'Non-reactive sluggish cases']
  },
  {
    name: 'Thuja Occidentalis',
    commonName: 'Arbor Vitae / Tree of Life',
    thermal: 'Chilly',
    thirst: 'Thirst for warm tea or thirstless',
    miasm: 'Sycosis',
    keynotes: ['King of Anti-sycotics', 'Ailments from bad effects of vaccination (Vaccinosis)', 'Fixed ideas (something alive in abdomen, body made of glass)', 'Warty excrescences, pedunculated fig-warts, condylomata', 'Perspiration sweetish, smelling like honey or garlic, mainly on uncovered parts'],
    modalities: {
      aggravations: ['Cold damp air', '3 AM & 3 PM', 'After vaccination', 'Fatty food / onion'],
      ameliorations: ['Warm dry air', 'Drawing limbs up', 'Passing flatus', 'Scratching']
    },
    commonPotencies: ['Mother Tincture (Q)', '30C', '200C', '1M', '10M'],
    clinicalUses: ['Warts, polyps & skin tags', 'Post-vaccinal autism / eczema', 'Fibroids & ovarian cysts', 'Chronic sycotic catarrh']
  },
  {
    name: 'Tuberculinum Bovinum',
    commonName: 'Tuberculous Nosode',
    thermal: 'Chilly',
    thirst: 'Thirst for cold milk',
    miasm: 'Tubercular',
    keynotes: ['Cosmopolitan desire to travel and wander without purpose', 'Constant changes in symptoms and remedy failure', 'Rapid emaciation despite ravenous appetite', 'Catch cold from the slightest breath of fresh air'],
    modalities: {
      aggravations: ['Before storms', 'Cold damp air', 'Standing', 'Early morning'],
      ameliorations: ['Open brisk fresh air', 'Continuous motion', 'Traveling by car or train']
    },
    commonPotencies: ['200C', '1M', '10M'],
    clinicalUses: ['Recurrent bronchopneumonia & asthma', 'Enlarged cervical lymphadenitis', 'Eczema in folds of skin', 'Failure to thrive in infants']
  }
];

export const COMMON_RUBRICS = [
  {
    id: 'rub-1',
    chapter: 'Mind',
    rubric: 'Mind - Fear - Death, of - Sudden panic with prediction of time',
    remedyIntensity: 3,
    associatedRemedies: ['Aconitum Napellus', 'Arsenicum Album', 'Belladonna', 'Phosphorus']
  },
  {
    id: 'rub-2',
    chapter: 'Mind',
    rubric: 'Mind - Consolation - Aggravates - Weeping when sympathized with',
    remedyIntensity: 4,
    associatedRemedies: ['Natrum Muriaticum', 'Ignatia Amara', 'Sepia Officinalis', 'Silicea']
  },
  {
    id: 'rub-3',
    chapter: 'Mind',
    rubric: 'Mind - Fastidious - Everything in order, clean, anxious restlessness',
    remedyIntensity: 3,
    associatedRemedies: ['Arsenicum Album', 'Nux Vomica', 'Anacardium', 'Carcinosin']
  },
  {
    id: 'rub-4',
    chapter: 'Mind',
    rubric: 'Mind - Ailments from - Grief, sorrow, dejection - Silent brooding',
    remedyIntensity: 4,
    associatedRemedies: ['Ignatia Amara', 'Natrum Muriaticum', 'Phosphoric Acid', 'Staphysagria']
  },
  {
    id: 'rub-5',
    chapter: 'Mind',
    rubric: 'Mind - Irritability - Business affairs, preoccupied with - Snappish',
    remedyIntensity: 3,
    associatedRemedies: ['Nux Vomica', 'Bryonia Alba', 'Chamomilla', 'Lycopodium Clavatum']
  },
  {
    id: 'rub-6',
    chapter: 'Generals',
    rubric: 'Generals - Thermal - Chilly - Extremely sensitive to draft and cold',
    remedyIntensity: 4,
    associatedRemedies: ['Hepar Sulphuris Calcareum', 'Silicea', 'Psorinum', 'Arsenicum Album', 'Calcarea Carbonica']
  },
  {
    id: 'rub-7',
    chapter: 'Generals',
    rubric: 'Generals - Thermal - Hot - Uncovers feet, suffocated in warm room',
    remedyIntensity: 4,
    associatedRemedies: ['Sulphur', 'Pulsatilla Pratensis', 'Medorrhinum', 'Lachesis Mutus']
  },
  {
    id: 'rub-8',
    chapter: 'Stomach',
    rubric: 'Stomach - Thirst - Small quantities frequently - Extreme dry burning',
    remedyIntensity: 3,
    associatedRemedies: ['Arsenicum Album', 'China Officinalis', 'Hyoscyamus', 'Belladonna']
  },
  {
    id: 'rub-9',
    chapter: 'Stomach',
    rubric: 'Stomach - Desires - Sweets, sugar, candy',
    remedyIntensity: 3,
    associatedRemedies: ['Lycopodium Clavatum', 'Argentum Nitricum', 'Sulphur', 'Calcarea Carbonica', 'Medorrhinum']
  },
  {
    id: 'rub-10',
    chapter: 'Stomach',
    rubric: 'Stomach - Desires - Salt and salty food items',
    remedyIntensity: 4,
    associatedRemedies: ['Natrum Muriaticum', 'Phosphorus', 'Medorrhinum', 'Causticum']
  },
  {
    id: 'rub-11',
    chapter: 'Generals',
    rubric: 'Generals - Modalities - Motion - First motion agg, continued motion amel',
    remedyIntensity: 4,
    associatedRemedies: ['Rhus Toxicodendron', 'Ruta Graveolens', 'Calcarea Fluorica', 'Conium Mac']
  },
  {
    id: 'rub-12',
    chapter: 'Generals',
    rubric: 'Generals - Modalities - Absolute Rest amel, slight motion agg',
    remedyIntensity: 4,
    associatedRemedies: ['Bryonia Alba', 'Colocynthis', 'Phytolacca', 'Nux Vomica']
  },
  {
    id: 'rub-13',
    chapter: 'Generals',
    rubric: 'Generals - Vaccination - Bad effects of - Warts, eruptions, asthma',
    remedyIntensity: 4,
    associatedRemedies: ['Thuja Occidentalis', 'Silicea', 'Sulphur', 'Malandrinum', 'Vaccininum']
  },
  {
    id: 'rub-14',
    chapter: 'Head',
    rubric: 'Head - Pain - Sun, exposure to - Throbbing with red face',
    remedyIntensity: 3,
    associatedRemedies: ['Glonoinum', 'Natrum Muriaticum', 'Belladonna', 'Gelsemium Sempervirens']
  },
  {
    id: 'rub-15',
    chapter: 'Female',
    rubric: 'Female - Bearing down sensation - Must sit close and cross legs',
    remedyIntensity: 4,
    associatedRemedies: ['Sepia Officinalis', 'Lilium Tigrinum', 'Murex Purpurea', 'Belladonna']
  }
];

export const POTENCY_OPTIONS: string[] = [
  'Mother Tincture (Q)',
  '3X',
  '6X',
  '12X',
  '6C',
  '30C',
  '200C',
  '1M',
  '10M',
  '50M',
  'CM',
  'LM 1',
  'LM 2',
  'LM 3',
  'LM 6',
  'LM 12',
  'LM 30'
];

export const VEHICLE_OPTIONS: string[] = [
  'Sugar Globules / Pills #30',
  'Sugar Globules / Pills #40',
  'Liquid Dilution (Distilled Water)',
  'Liquid Dilution (Dispensing Alcohol)',
  'Bio-Chemic Tablets',
  'Mother Tincture Drops',
  'Trituration Powder',
  'Ointment / External'
];

export const FREQUENCY_OPTIONS: string[] = [
  'Once daily (Morning empty stomach)',
  'Twice daily (Morning & Night)',
  'Three times daily (TDS)',
  'Four times daily (QID)',
  'Single dose (Stat)',
  'Weekly single dose',
  'SOS (As needed during acute pain)'
];
