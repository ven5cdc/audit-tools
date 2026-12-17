'use strict'

const isolationSources = {
  appendix: ['CDC Appendix A', 'https://www.cdc.gov/infection-control/hcp/isolation-precautions/appendix-a-type-duration.html'],
  auris: ['CDC C. auris guidance', 'https://www.cdc.gov/candida-auris/hcp/infection-control/index.html'],
  birdFlu: ['CDC novel influenza A healthcare guidance', 'https://www.cdc.gov/bird-flu/hcp/novel-flu-infection-control/'],
  cdiff: ['CDC C. diff acute care guidance', 'https://www.cdc.gov/c-diff/hcp/clinical-guidance/index.html'],
  cre: ['CDC CRE guidance', 'https://www.cdc.gov/cre/hcp/infection-control/index.html'],
  diphtheria: ['CDC diphtheria guidance', 'https://www.cdc.gov/diphtheria/hcp/clinical-guidance/index.html'],
  ebp: ['CDC nursing home Enhanced Barrier Precautions', 'https://www.cdc.gov/long-term-care-facilities/hcp/prevent-mdro/ppe.html'],
  flu: ['CDC seasonal influenza guidance', 'https://www.cdc.gov/flu/hcp/infection-control/healthcare-settings.html'],
  measles: ['CDC measles healthcare guidance', 'https://www.cdc.gov/infection-control/hcp/measles/index.html'],
  mdro: ['CDC MDRO recommendations', 'https://www.cdc.gov/infection-control/hcp/mdro-management/summary-recommendations.html'],
  mpox: ['CDC mpox healthcare guidance', 'https://www.cdc.gov/monkeypox/hcp/infection-control/healthcare-settings.html'],
  mrsa: ['CDC MRSA guidance', 'https://www.cdc.gov/mrsa/hcp/infection-control/index.html'],
  noro: ['CDC norovirus outbreak recommendations', 'https://www.cdc.gov/infection-control/hcp/norovirus-guidelines/summary-recommendations.html'],
  respiratory: ['CDC respiratory virus healthcare guidance', 'https://www.cdc.gov/infection-control/hcp/viral-respiratory-prevention/index.html'],
  scabies: ['CDC crusted scabies guidance', 'https://www.cdc.gov/scabies/php/public-health-strategy-crusted/index.html'],
  tb: ['CDC tuberculosis healthcare guideline', 'https://www.cdc.gov/mmwr/preview/mmwrhtml/rr5417a1.htm'],
  varicella: ['CDC varicella clinical overview', 'https://www.cdc.gov/chickenpox/hcp/clinical-overview/index.html'],
  vhf: ['CDC viral hemorrhagic fever healthcare guidance', 'https://www.cdc.gov/viral-hemorrhagic-fevers/hcp/infection-control/index.html'],
}

const throughoutCare = 'Throughout patient care.'
const whileIll = 'While the patient is ill.'
const afterDayOfTreatment = 'Through the first 24 hours of effective treatment.'
const mdroDuration = 'CDC gives no universal stop date. Follow facility infection prevention guidance.'
const nursingHomeMdro = {
  context: 'Nursing homes · when Enhanced Barrier Precautions apply',
  precautions: ['enhanced'],
  duration: 'For the resident’s stay when used for MDRO infection or colonization.',
  note: 'Use Contact Precautions when indicated, such as with acute diarrhea, uncontained drainage, or during an outbreak investigation as directed by public health.',
}

const isolationEntries = [
  {
    name: 'Adenovirus',
    scenarios: [
      { context: 'Pneumonia', precautions: ['droplet', 'contact'], duration: whileIll,
        note: 'Extend precautions for patients who are immunocompromised because shedding can last longer.' },
      { context: 'Acute viral conjunctivitis', precautions: ['contact'], duration: whileIll },
      { context: 'Gastroenteritis · diapered or incontinent patient', precautions: ['contact'], duration: whileIll },
      { context: 'Gastroenteritis · other patients', precautions: ['standard'], duration: throughoutCare,
        note: 'Add Contact Precautions as needed to control an institutional outbreak.' },
    ],
  },
  {
    name: 'Bacterial gastroenteritis (selected causes)',
    scope: 'Includes Campylobacter, Salmonella, Shigella, diarrheagenic E. coli, cholera, and Yersinia enterocolitica.',
    aliases: ['Campylobacter', 'Salmonella', 'salmonellosis', 'Shigella', 'shigellosis', 'STEC', 'E. coli', 'cholera', 'Yersinia'],
    scenarios: [
      { context: 'Patients who wear diapers or are incontinent', precautions: ['contact'], duration: whileIll },
      { context: 'Other patients with the included enteric bacteria', precautions: ['standard'], duration: throughoutCare,
        note: 'Add Contact Precautions for institutional outbreak control. Look up C. diff separately.' },
    ],
  },
  {
    name: 'C. diff (Clostridioides difficile)',
    aliases: ['CDI', 'cdiff', 'Clostridium difficile', 'pseudomembranous colitis'],
    sources: ['cdiff', 'appendix'],
    scenarios: [
      { context: 'Acute care · suspected infection', precautions: ['contact'],
        duration: 'Begin precautions when CDI is suspected and maintain them while evaluating the cause of diarrhea.' },
      { context: 'Acute care · confirmed infection', precautions: ['contact'],
        duration: 'At least 48 hours after diarrhea resolves. Facilities may continue precautions through the hospital stay.',
        note: 'Place symptomatic patients in a single room with a dedicated toilet when possible.' },
    ],
  },
  {
    name: 'Candida auris (C. auris)',
    aliases: ['C auris', 'cauris', 'Candidozyma auris', 'MDRO'],
    sources: ['auris', 'ebp'],
    scenarios: [
      { context: 'Acute care or long-term acute care hospitals · infection or colonization', precautions: ['contact'],
        duration: 'Through the full inpatient stay, including subsequent inpatient stays.' },
      { context: 'Nursing homes and skilled nursing facilities · when Contact Precautions apply', precautions: ['contact'],
        duration: 'Maintain setting-appropriate precautions throughout the stay.',
        note: 'Follow local or state guidance on when to move from Contact to Enhanced Barrier Precautions.' },
      { context: 'Nursing homes and skilled nursing facilities · when Contact Precautions do not apply', precautions: ['enhanced'],
        duration: 'Continue throughout the stay. CDC advises against routine colonization retesting.' },
    ],
  },
  {
    name: 'Carbapenem-resistant Enterobacterales (CRE)',
    aliases: ['CP-CRE', 'KPC', 'NDM', 'carbapenemase producing Enterobacterales', 'MDRO'],
    sources: ['cre', 'mdro', 'ebp'],
    scenarios: [
      { context: 'Acute care · infection or colonization', precautions: ['contact'], duration: mdroDuration },
      nursingHomeMdro,
    ],
  },
  {
    name: 'Chickenpox (varicella)',
    aliases: ['VZV', 'varicella zoster', 'chicken pox'],
    sources: ['appendix', 'varicella'],
    scenarios: [
      { precautions: ['airborne', 'contact'], duration: 'Continue until every lesion is dry and has crusted.',
        note: 'For vaccinated patients whose lesions do not crust, CDC identifies the end of contagiousness as 24 hours with no new lesions. Consult infection prevention for immunocompromised patients with varicella pneumonia.' },
    ],
  },
  {
    name: 'COVID-19 (SARS-CoV-2)',
    aliases: ['covid', 'covid19', 'sars cov 2', 'coronavirus'],
    sources: ['appendix', 'respiratory'],
    scope: 'For suspected or confirmed infection, use a single room and wear a gown, gloves, eye protection, and an N95 or higher respirator. Use an airborne infection isolation room for aerosol-generating procedures when possible.',
    scenarios: [
      { context: 'Mild or moderate illness · without moderate or severe immunocompromise', precautions: ['specific'],
        duration: 'At least 10 days from symptom onset. Symptoms must be improving and fever must have been absent for 24 hours without fever-reducing medicine.' },
      { context: 'Asymptomatic throughout · without moderate or severe immunocompromise', precautions: ['specific'],
        duration: 'At least 10 days after the first positive viral test.' },
      { context: 'Severe or critical illness · without moderate or severe immunocompromise', precautions: ['specific'],
        duration: '10–20 days from symptom onset, with improved symptoms and 24 hours fever-free without fever-reducing medicine.',
        note: 'Use the CDC criteria to assess the interval. A test-based strategy may help inform the duration.' },
      { context: 'Moderate or severe immunocompromise', precautions: ['specific'],
        duration: 'Use CDC’s test-based criteria and consult an infectious disease specialist when available.' },
    ],
  },
  {
    name: 'Diphtheria',
    aliases: ['Corynebacterium diphtheriae'],
    sources: ['diphtheria', 'appendix'],
    scenarios: [
      { context: 'Pharyngeal disease', precautions: ['droplet'],
        duration: 'Continue until the antibiotic course is complete and cultures are negative.',
        note: 'For toxigenic strains, CDC calls for 2 consecutive negative cultures 24 hours apart after antibiotics are complete.' },
      { context: 'Cutaneous disease', precautions: ['contact'],
        duration: 'Continue until cultures are negative.',
        note: 'For toxigenic strains, CDC calls for 2 consecutive negative cultures 24 hours apart after antibiotics are complete.' },
    ],
  },
  {
    name: 'Enterovirus and hand, foot, and mouth disease',
    aliases: ['HFMD', 'Coxsackie', 'echovirus', 'hand foot mouth'],
    scenarios: [
      { context: 'Children who wear diapers or are incontinent', precautions: ['contact'], duration: whileIll },
      { context: 'Other patients with non-polio enterovirus infection', precautions: ['standard'], duration: throughoutCare,
        note: 'Add Contact Precautions for institutional outbreak control.' },
    ],
  },
  {
    name: 'Group A streptococcal disease',
    aliases: ['GAS', 'strep A', 'strep throat', 'Streptococcus pyogenes', 'scarlet fever'],
    scenarios: [
      { context: 'Pneumonia, serious invasive disease, or pharyngitis or scarlet fever in infants and young children',
        precautions: ['droplet'], duration: afterDayOfTreatment, note: 'Add Contact Precautions for draining skin lesions as indicated below.' },
      { context: 'Major skin, wound, or burn infection', precautions: ['contact', 'droplet'],
        duration: 'Use precautions through the first 24 hours of effective treatment. Continue Contact Precautions while drainage remains uncontained.' },
      { context: 'Minor or limited skin, wound, or burn infection', precautions: ['standard'],
        duration: 'Use Standard Precautions when a dressing covers the wound and contains the drainage.' },
    ],
  },
  {
    name: 'Hepatitis A',
    aliases: ['HAV'],
    scenarios: [
      { context: 'Patient wearing diapers or incontinent', precautions: ['contact'],
        duration: 'Age under 3 years: the hospital stay. Age 3–14 years: 2 weeks from symptom onset. Age over 14 years: 1 week from symptom onset.' },
      { context: 'Other patients', precautions: ['standard'], duration: throughoutCare },
    ],
  },
  {
    name: 'Haemophilus influenzae type b (Hib)',
    aliases: ['H flu', 'Hib meningitis', 'epiglottitis'],
    scenarios: [
      { context: 'Meningitis, epiglottitis, or pneumonia in infants and children', precautions: ['droplet'], duration: afterDayOfTreatment },
      { context: 'Pneumonia in adults', precautions: ['standard'], duration: throughoutCare },
    ],
  },
  {
    name: 'Herpes simplex (HSV)',
    aliases: ['HSV-1', 'HSV-2', 'genital herpes', 'oral herpes'],
    scenarios: [
      { context: 'Severe primary or disseminated mucocutaneous infection, or neonatal infection', precautions: ['contact'],
        duration: 'Continue through drying and crusting of lesions.', note: 'Appendix A has separate criteria for some exposed newborns.' },
      { context: 'Recurrent mucocutaneous infection or HSV encephalitis', precautions: ['standard'], duration: throughoutCare },
    ],
  },
  {
    name: 'Human immunodeficiency virus (HIV)',
    aliases: ['AIDS'],
    scenarios: [{ precautions: ['standard'], duration: throughoutCare }],
  },
  {
    name: 'Human metapneumovirus',
    aliases: ['hMPV', 'metapneumovirus'],
    scenarios: [{ precautions: ['contact'], duration: whileIll, note: 'Use a mask as indicated under Standard Precautions.' }],
  },
  {
    name: 'Impetigo',
    scenarios: [{ precautions: ['contact'], duration: afterDayOfTreatment }],
  },
  {
    name: 'Influenza (seasonal)',
    aliases: ['flu', 'influenza A', 'influenza B'],
    sources: ['flu'],
    scenarios: [
      { context: 'Suspected or confirmed illness', precautions: ['droplet'],
        duration: 'Use for 7 days from illness onset or for 24 hours after fever and respiratory symptoms resolve, whichever ends later.',
        note: 'Young children or severely immunocompromised patients may need longer precautions.' },
    ],
  },
  {
    name: 'Influenza A (novel strains, including avian influenza)',
    aliases: ['bird flu', 'avian flu', 'H5N1', 'H7N9'],
    sources: ['birdFlu'],
    scenarios: [
      { context: 'Confirmed, probable, or under investigation for novel influenza A associated with severe disease',
        precautions: ['airborne', 'contact'], duration: 'Consult infection prevention and public health on when precautions can end.',
        note: 'Use eye protection and an airborne infection isolation room. See the CDC guidance for alternatives while arranging transfer if the room is unavailable.' },
    ],
  },
  {
    name: 'Legionella pneumonia',
    aliases: ['legionellosis', 'Legionnaires disease'],
    scenarios: [{ precautions: ['standard'], duration: throughoutCare }],
  },
  {
    name: 'Measles (rubeola)',
    sources: ['measles', 'appendix'],
    scenarios: [
      { context: 'Suspected or confirmed measles', precautions: ['airborne'],
        duration: 'Through day 4 after the rash starts, counting the first rash day as day 0. Continue for the full illness if immunocompromised.',
        note: 'Place suspected or confirmed cases in an airborne infection isolation room. Staff entering the room need at least a fit-tested N95, regardless of immunity.' },
    ],
  },
  {
    name: 'Meningococcal disease',
    aliases: ['Neisseria meningitidis', 'meningococcal meningitis', 'meningococcemia'],
    scenarios: [
      { context: 'Suspected or confirmed meningococcal meningitis, pneumonia, or sepsis', precautions: ['droplet'],
        duration: afterDayOfTreatment, note: 'Contact infection prevention about healthcare personnel exposed to respiratory secretions.' },
    ],
  },
  {
    name: 'Mpox',
    aliases: ['monkeypox', 'MPXV'],
    sources: ['mpox'],
    scenarios: [
      { context: 'Suspected or confirmed infection', precautions: ['specific'],
        duration: 'Suspected: until ruled out. Confirmed: until all scabs have separated and new skin has formed beneath them.',
        note: 'Use a single room with a dedicated bathroom, plus gown, gloves, eye protection, and an N95 or higher respirator. Use an airborne infection isolation room for procedures likely to spread oral secretions.' },
    ],
  },
  {
    name: 'MRSA',
    aliases: ['methicillin resistant Staphylococcus aureus', 'MDRO'],
    sources: ['mrsa', 'mdro', 'ebp'],
    scenarios: [
      { context: 'Acute care · infection or colonization', precautions: ['contact'], duration: mdroDuration },
      nursingHomeMdro,
    ],
  },
  {
    name: 'Mumps',
    aliases: ['infectious parotitis'],
    scenarios: [{ precautions: ['droplet'], duration: 'Through 5 days after salivary gland swelling begins.' }],
  },
  {
    name: 'Norovirus',
    aliases: ['Norwalk virus', 'viral gastroenteritis'],
    sources: ['noro', 'appendix'],
    scenarios: [
      { precautions: ['contact'], duration: 'Continue for at least 48 hours after symptoms resolve.',
        note: 'During outbreaks, consider extending precautions for medically complex patients, infants, and young children. CDC recommends soap and water after patient care or contact during outbreaks.' },
    ],
  },
  {
    name: 'Parainfluenza',
    aliases: ['HPIV'],
    scenarios: [
      { context: 'Respiratory infection in infants and young children', precautions: ['contact'], duration: whileIll,
        note: 'Patients who are immunosuppressed may shed virus for longer. Review the duration with infection prevention.' },
    ],
  },
  {
    name: 'Pertussis (whooping cough)',
    aliases: ['Bordetella pertussis'],
    scenarios: [{ precautions: ['droplet'], duration: 'Continue through 5 days of effective antibiotic therapy.' }],
  },
  {
    name: 'Respiratory syncytial virus (RSV)',
    scenarios: [
      { context: 'Infants, young children, and immunocompromised adults', precautions: ['contact'], duration: whileIll,
        note: 'Extend Contact Precautions for immunocompromised patients because shedding may continue. Use masks as indicated by Standard Precautions.' },
    ],
  },
  {
    name: 'Rhinovirus',
    scenarios: [
      { precautions: ['droplet'], duration: whileIll,
        note: 'Add Contact Precautions if close contact with copious moist secretions is likely, for example when caring for a young infant.' },
    ],
  },
  {
    name: 'Rotavirus',
    aliases: ['viral gastroenteritis'],
    scenarios: [{ precautions: ['contact'], duration: whileIll, note: 'Shedding can continue after symptoms. Follow facility procedures for diaper handling and environmental disinfection.' }],
  },
  {
    name: 'Rubella (German measles)',
    scenarios: [
      { context: 'Acquired rubella', precautions: ['droplet'], duration: 'Continue through day 7 after the rash starts.' },
      { context: 'Congenital rubella', precautions: ['contact'], duration: 'Generally through age 1 year.',
        note: 'Appendix A allows Standard Precautions if nasopharyngeal and urine cultures are repeatedly negative after 3 months of age.' },
    ],
  },
  {
    name: 'Scabies',
    aliases: ['Sarcoptes scabiei', 'Norwegian scabies'],
    sources: ['appendix', 'scabies'],
    scenarios: [
      { context: 'Classic scabies', precautions: ['contact'], duration: afterDayOfTreatment },
      { context: 'Crusted scabies in an institutional setting', precautions: ['contact'],
        duration: 'Maintain precautions until skin scrapings are negative.' },
    ],
  },
  {
    name: 'Shingles (herpes zoster)',
    aliases: ['VZV', 'varicella zoster'],
    scenarios: [
      { context: 'Disseminated disease', precautions: ['airborne', 'contact'], duration: whileIll },
      { context: 'Localized disease in an immunocompromised patient', precautions: ['airborne', 'contact'],
        duration: 'Continue while ruling out disseminated disease.' },
      { context: 'Localized disease in an immunocompetent patient with coverable lesions', precautions: ['standard'],
        duration: 'Keep lesions covered until they dry and crust.' },
    ],
  },
  {
    name: 'Tuberculosis (TB)',
    aliases: ['Mycobacterium tuberculosis', 'MTB', 'latent TB', 'LTBI'],
    sources: ['appendix', 'tb'],
    scenarios: [
      { context: 'Suspected pulmonary or laryngeal TB', precautions: ['airborne'],
        duration: 'Follow CDC criteria for ruling out infectious TB and consult infection prevention before stopping precautions.',
        note: 'The assessment includes an alternative diagnosis or the specified sputum testing criteria. See the full guidance.' },
      { context: 'Confirmed pulmonary or laryngeal TB', precautions: ['airborne'],
        duration: 'Before stopping, review clinical response, effective treatment, and required sputum results with infection prevention and the TB program.' },
      { context: 'Extrapulmonary TB with a draining lesion', precautions: ['airborne', 'contact'],
        duration: 'Continue until the patient improves and either drainage stops or 3 consecutive drainage cultures are negative.',
        note: 'Evaluate for concurrent pulmonary TB.' },
      { context: 'Extrapulmonary TB without a draining lesion, including TB meningitis', precautions: ['standard'],
        duration: throughoutCare, note: 'Evaluate for concurrent pulmonary TB. For infants and children, use Airborne Precautions until active pulmonary TB is ruled out in visiting family members.' },
      { context: 'Latent TB infection with no evidence of active disease', precautions: ['standard'], duration: throughoutCare },
    ],
  },
  {
    name: 'Viral hemorrhagic fevers',
    aliases: ['VHF', 'Ebola', 'Marburg', 'Lassa', 'Crimean-Congo', 'CCHF', 'Junin', 'Machupo', 'Chapare', 'Guanarito', 'Sabia'],
    sources: ['vhf', 'appendix'],
    scenarios: [
      { context: 'Suspected or confirmed case covered by the CDC VHF guidance', precautions: ['specific'],
        duration: 'Determine case by case with the appropriate public health authorities.',
        note: 'Use the disease-specific isolation and PPE guidance and alert infection prevention and public health promptly.' },
    ],
  },
  {
    name: 'VRE',
    aliases: ['vancomycin resistant enterococci', 'vancomycin resistant enterococcus', 'MDRO'],
    sources: ['mdro', 'ebp'],
    scenarios: [
      { context: 'Acute care · infection or colonization with a target MDRO', precautions: ['contact'], duration: mdroDuration },
      nursingHomeMdro,
    ],
  },
]
